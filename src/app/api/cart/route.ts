import config from '@payload-config'
import { getPayload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { submitCart } from '@/lib/cartOrder'
import { clientHash } from '@/lib/clientHash'
import { siteMode } from '@/lib/courseRequest'
import { crmStateByKey, passToCrm } from '@/lib/crm/pass'
import { invoicePath } from '@/lib/invoice'
import { sendOrderMail } from '@/lib/orderMail'

/** 10 курсов × 50 слушателей × ФИО, телефон, почта — с запасом. */
const MAX_BODY = 200_000
const globalStore = globalThis as { __cartLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__cartLimiter ??= createRateLimiter({ limit: 6, windowMs: 60_000 })
const limiter = globalStore.__cartLimiter

function reply(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

/**
 * Оформление заказа из корзины. Заказ сохраняется вместе с записью очереди и сразу уходит сделкой
 * (строка на каждый курс) в Битрикс24; покупателю — письмо (если почта сайта настроена),
 * организации — счёт PDF на курсы «оплатить сейчас». Ответ честно говорит, ушла ли сделка
 * (`crm`: sent / queued / demo).
 */
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return reply(
      { status: 'bad_request', error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' },
      415,
    )
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return reply({ status: 'rate_limited', error: 'Слишком много попыток. Подождите минуту.' }, 429)
  const text = await request.text()
  if (text.length > MAX_BODY)
    return reply(
      { status: 'bad_request', error: 'Слишком длинный текст. Сократите его и отправьте ещё раз.' },
      413,
    )
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return reply(
      { status: 'bad_request', error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' },
      400,
    )
  }

  const payload = await getPayload({ config })
  const result = await submitCart(payload, body, hash)
  switch (result.status) {
    case 'invalid':
      return reply({ status: 'invalid', errors: result.errors }, 422)
    case 'changed':
      return reply(
        {
          status: 'changed',
          error:
            'Пока вы оформляли заказ, в корзине изменились даты или курсы. Проверьте корзину и нажмите ещё раз.',
        },
        409,
      )
    case 'price_changed':
      return reply({ status: 'price_changed', payNow: result.payNow, total: result.total }, 409)
    case 'rate_limited':
      return reply(
        {
          status: 'rate_limited',
          error:
            'С этого телефона уже много заказов за последний час. Попробуйте позже или позвоните нам.',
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
      payNow: result.payNow,
      total: result.total,
      bonus: result.bonus,
      payment: result.payment,
      email: result.email,
      key: result.key,
      crm,
      mailed,
      invoice: result.invoice ? invoicePath(result.number, result.invoice) : null,
      pay: result.pay,
    },
    result.repeated ? 200 : 201,
  )
}
