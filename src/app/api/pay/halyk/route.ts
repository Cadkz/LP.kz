import config from '@payload-config'
import { getPayload } from 'payload'
import { handleNotice } from '@/lib/halyk'

/** Уведомление банка может прийти JSON или формой — читаем оба вида. */
async function readBody(request: Request): Promise<Record<string, unknown> | null> {
  const text = (await request.text()).slice(0, 20_000)
  if (!text) return null
  try {
    const json = JSON.parse(text)
    return json && typeof json === 'object' ? json : null
  } catch {
    return Object.fromEntries(new URLSearchParams(text))
  }
}

/**
 * Уведомление Halyk ePay об оплате (postLink и failurePostLink). Проверяем секрет платежа, затем
 * сервер сам спрашивает банк о статусе — «оплачено» ставит только ответ банка.
 */
export async function POST(request: Request) {
  const body = await readBody(request)
  if (!body) return new Response('bad request', { status: 400 })
  const payload = await getPayload({ config })
  const result = await handleNotice(payload, body)
  if (result === 'forbidden') return new Response('forbidden', { status: 403 })
  if (result === 'error') return new Response('retry later', { status: 503 })
  return new Response('ok', { status: 200 })
}
