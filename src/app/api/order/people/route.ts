import config from '@payload-config'
import { getPayload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { clientHash } from '@/lib/clientHash'
import { savePeople } from '@/lib/orderPeople'

/** 10 курсов × 50 сотрудников × ФИО, телефон, почта — с запасом. */
const MAX_BODY = 200_000
const globalStore = globalThis as { __peopleLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__peopleLimiter ??= createRateLimiter({ limit: 10, windowMs: 60_000 })
const limiter = globalStore.__peopleLimiter

function reply(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** Сотрудники организации после оплаты: номер заказа, ключ ссылки и кто учится на каждом курсе. */
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 415)
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return reply({ error: 'Слишком много попыток. Подождите минуту.' }, 429)
  const text = await request.text()
  if (text.length > MAX_BODY)
    return reply({ error: 'Слишком длинный текст. Сократите его и отправьте ещё раз.' }, 413)
  let body: { number?: unknown; key?: unknown; people?: unknown } | null = null
  try {
    body = JSON.parse(text)
  } catch {
    return reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400)
  }
  const number = typeof body?.number === 'string' ? body.number.slice(0, 40) : ''
  const key = typeof body?.key === 'string' ? body.key.slice(0, 100) : ''
  if (!number || !key)
    return reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400)
  const result = await savePeople(await getPayload({ config }), number, key, body?.people)
  if (result.status === 'saved') return reply(result, 200)
  if (result.status === 'invalid') return reply(result, 422)
  if (result.status === 'closed')
    return reply({ error: 'Все места уже заполнены или заказ не оплачен. Обновите страницу.' }, 409)
  return reply({ error: 'Заказ не найден. Откройте ссылку из письма или позвоните нам.' }, 404)
}
