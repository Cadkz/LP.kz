'use client'

declare global {
  interface Window {
    halyk?: { pay: (payment: unknown) => void }
  }
}

/** Скрипт платёжной страницы банка: подключается один раз, по требованию. */
function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (window.halyk) return resolve()
    const found = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`)
    const script = found ?? document.createElement('script')
    script.addEventListener('load', () => resolve(), { once: true })
    script.addEventListener('error', () => reject(new Error('script')), { once: true })
    if (!found) {
      script.src = src
      script.async = true
      document.head.appendChild(script)
    }
  })
}

export type PayStart =
  | { state: 'redirect' }
  | { state: 'paid' }
  | { state: 'error'; error: string }
  /** Банк не принимает оплату: повтор не поможет, на странице заказа — другой способ. */
  | { state: 'refused'; error: string }

/** Номер заказа и ключ из ссылки вида /pay/<номер>?key=… (её отдаёт сервер после заказа). */
export function parsePayPath(path: string) {
  const url = new URL(path, 'https://l-p.kz')
  const number = decodeURIComponent(url.pathname.split('/')[2] ?? '')
  const key = url.searchParams.get('key') ?? ''
  return number && key ? { number, key } : null
}

/** Страница оплаты заказа — та же ссылка, что в письме, без следов прошлой попытки. */
export const orderPayPath = (number: string, key: string) =>
  `/pay/${encodeURIComponent(number)}?${new URLSearchParams({ key })}`

/**
 * Оплата заказа картой: сервер создаёт попытку и отдаёт объект для halyk.pay (сумму считает
 * сервер), браузер подключает скрипт банка и уходит на страницу Halyk.
 */
export async function startHalykPay(number: string, key: string): Promise<PayStart> {
  let reply: Record<string, unknown> = {}
  try {
    const response = await fetch('/api/pay/start', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ number, key }),
    })
    reply = await response.json().catch(() => ({}))
    if (reply.status === 'paid') return { state: 'paid' }
    if (reply.status === 'bank_refused') return { state: 'refused', error: String(reply.error) }
    if (!response.ok || reply.status !== 'ready')
      return {
        state: 'error',
        error:
          typeof reply.error === 'string'
            ? reply.error
            : 'Не удалось начать оплату. Попробуйте ещё раз.',
      }
  } catch {
    return { state: 'error', error: 'Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.' }
  }
  try {
    await loadScript(String(reply.script))
    if (!window.halyk) throw new Error('halyk')
    window.halyk.pay(reply.payment)
    return { state: 'redirect' }
  } catch {
    return {
      state: 'error',
      error: 'Страница банка не открылась. Отключите блокировщик рекламы или попробуйте ещё раз.',
    }
  }
}
