import config from '@payload-config'
import { getPayload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { clientHash } from '@/lib/clientHash'
import { siteMode } from '@/lib/courseRequest'
import { crmStateByKey, passToCrm } from '@/lib/crm/pass'
import { invoicePath } from '@/lib/invoice'
import { submitOrder } from '@/lib/order'
import { sendOrderMail } from '@/lib/orderMail'

/** 50 слушателей × ФИО, телефон, почта — с запасом. */
const MAX_BODY = 40_000
const globalStore = globalThis as { __orderLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__orderLimiter ??= createRateLimiter({ limit: 6, windowMs: 60_000 })
const limiter = globalStore.__orderLimiter

function reply(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

/**
 * Оформление заказа на курс. Заказ сохраняется вместе с записью очереди и сразу уходит сделкой
 * в Битрикс24; покупателю — письмо (если почта сайта настроена), организации — счёт PDF.
 * Ответ честно говорит, ушла ли сделка (`crm`: sent / queued / demo).
 */
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return reply({ status: 'bad_request', error: 'Некорректный запрос' }, 415)
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return reply({ status: 'rate_limited', error: 'Слишком много попыток. Подождите минуту.' }, 429)
  const text = await request.text()
  if (text.length > MAX_BODY)
    return reply({ status: 'bad_request', error: 'Слишком большой запрос' }, 413)
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply({ status: 'bad_request', error: 'Некорректный запрос' }, 400)
  }

  const payload = await getPayload({ config })
  const result = await submitOrder(payload, body, hash)
  switch (result.status) {
    case 'invalid':
      return reply({ status: 'invalid', errors: result.errors }, 422)
    case 'unavailable':
      return reply(
        {
          status: 'unavailable',
          error:
            'На эти даты запись закрылась или курс сняли с расписания. Откройте страницу курса — там актуальные даты.',
          course: result.course,
        },
        409,
      )
    case 'price_changed':
      return reply({ status: 'price_changed', price: result.price, total: result.total }, 409)
    case 'rate_limited':
      return reply(
        {
          status: 'rate_limited',
          error: 'С этого телефона за последний час уже было много заказов. Попробуйте позже.',
        },
        429,
      )
    case 'key_conflict':
      return reply({ status: 'key_conflict' }, 409)
  }
  const crm = result.repeated
    ? await crmStateByKey(payload, result.idempotencyKey)
    : await passToCrm(payload, result.idempotencyKey)
  const mailed = result.repeated ? null : await sendOrderMail(payload, result.number)
  return reply(
    {
      status: 'created',
      mode: siteMode(),
      number: result.number,
      total: result.total,
      payment: result.payment,
      email: result.email,
      crm,
      mailed,
      invoice: result.invoice ? invoicePath(result.number, result.invoice) : null,
    },
    result.repeated ? 200 : 201,
  )
}
