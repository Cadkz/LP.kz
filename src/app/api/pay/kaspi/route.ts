import config from '@payload-config'
import { getPayload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { reply } from '@/lib/adminApi'
import { clientHash } from '@/lib/clientHash'
import { askKaspi, type KaspiResult } from '@/lib/orderMoney/kaspi'

const globalStore = globalThis as { __kaspiLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__kaspiLimiter ??= createRateLimiter({ limit: 10, windowMs: 60_000 })
const limiter = globalStore.__kaspiLimiter

const ERRORS: Record<Exclude<KaspiResult, 'asked' | 'paid'>, [string, number]> = {
  not_found: ['Заказ не найден. Откройте ссылку из письма или позвоните нам.', 404],
  not_allowed: ['По этому заказу счёт в Kaspi.kz здесь не получить. Позвоните нам — поможем.', 409],
  busy: [
    'Банк ещё обрабатывает платёж картой. Подождите несколько минут и нажмите снова — так вы не заплатите дважды.',
    409,
  ],
  bank_error: [
    'Банк не ответил, прошла ли оплата картой. Подождите пару минут и нажмите снова — так вы не заплатите дважды.',
    502,
  ],
}

/** Счёт в Kaspi.kz на тот же заказ вместо оплаты картой: номер заказа и ключ ссылки. */
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 415)
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return reply({ error: 'Слишком много попыток. Подождите минуту.' }, 429)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const number = typeof body?.number === 'string' ? body.number.slice(0, 40) : ''
  const key = typeof body?.key === 'string' ? body.key.slice(0, 100) : ''
  if (!number || !key)
    return reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400)
  const result = await askKaspi(await getPayload({ config }), number, key)
  if (result === 'asked' || result === 'paid') return reply({ status: result })
  const [error, status] = ERRORS[result]
  return reply({ status: result, error }, status)
}
