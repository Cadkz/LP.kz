import config from '@payload-config'
import { getPayload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { clientHash } from '@/lib/clientHash'
import { startPayment } from '@/lib/halyk'

const globalStore = globalThis as { __payLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__payLimiter ??= createRateLimiter({ limit: 10, windowMs: 60_000 })
const limiter = globalStore.__payLimiter

function reply(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

const ERRORS: Record<string, [string, number]> = {
  not_found: ['Заказ не найден. Откройте ссылку из письма или позвоните нам.', 404],
  not_payable: [
    'Этот заказ оплачивается не картой на сайте — менеджер пришлёт счёт или ссылку.',
    409,
  ],
  checking: ['Проверяем ваш прошлый платёж вместе с банком. Менеджер свяжется с вами.', 409],
  off: ['Оплата картой на сайте сейчас недоступна — менеджер пришлёт ссылку на оплату.', 503],
  too_many: ['Слишком много попыток оплаты. Позвоните нам — поможем оплатить.', 429],
  bank_error: ['Банк не ответил, деньги не списаны. Попробуйте ещё раз через минуту.', 502],
  bank_refused: ['Оплата картой временно не работает. Деньги не списаны, заказ сохранён.', 503],
}

/**
 * Начать оплату заказа картой: браузер присылает номер заказа и ключ ссылки, сервер создаёт попытку
 * и отдаёт объект для halyk.pay (с токеном на этот платёж). Сумму браузер не передаёт.
 */
export async function POST(request: Request) {
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return reply({ status: 'rate_limited', error: 'Слишком много попыток. Подождите минуту.' }, 429)
  const body = (await request.json().catch(() => null)) as {
    number?: unknown
    key?: unknown
  } | null
  const number = typeof body?.number === 'string' ? body.number.slice(0, 40) : ''
  const key = typeof body?.key === 'string' ? body.key.slice(0, 100) : ''
  if (!number || !key)
    return reply(
      { status: 'bad_request', error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' },
      400,
    )
  const payload = await getPayload({ config })
  const result = await startPayment(payload, number, key)
  if (result.status === 'ready') return reply(result, 200)
  if (result.status === 'paid') return reply({ status: 'paid' }, 200)
  const [error, code] = ERRORS[result.status] ?? ['Не удалось начать оплату.', 500]
  return reply({ status: result.status, error }, code)
}
