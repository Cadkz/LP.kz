import config from '@payload-config'
import { getPayload } from 'payload'
import { validateRequest } from '@/domain/courseRequest.mjs'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { clientHash } from '@/lib/clientHash'
import { saveCourseRequest, siteMode } from '@/lib/courseRequest'
import { crmStateByKey, passToCrm } from '@/lib/crm/pass'

const MAX_BODY = 6000
const globalStore = globalThis as { __requestLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__requestLimiter ??= createRateLimiter({ limit: 6, windowMs: 60_000 })
const limiter = globalStore.__requestLimiter

function reply(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

/**
 * Заявка с сайта: запись на курс, резерв, корпоративный запуск, вопрос. Сохраняется вместе
 * с записью очереди Битрикс24 и сразу передаётся лидом. Ответ честно говорит, ушла ли заявка
 * в Битрикс24 (`crm`: sent — передана, queued — в очереди на повтор, demo — Битрикс24 не подключён).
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
  const checked = validateRequest(body)
  if (!checked.ok) return reply({ status: 'invalid', errors: checked.errors }, 422)

  const payload = await getPayload({ config })
  const saved = await saveCourseRequest(payload, checked.value, hash)
  if (saved === 'rate_limited')
    return reply(
      {
        status: 'rate_limited',
        error:
          'С этого телефона уже много заявок за последний час. Попробуйте позже или позвоните нам.',
      },
      429,
    )
  if (saved === 'no_course')
    return reply(
      { status: 'invalid', errors: { form: 'Курс не найден. Обновите страницу курса.' } },
      422,
    )
  const crm = saved.repeated
    ? await crmStateByKey(payload, saved.idempotencyKey)
    : await passToCrm(payload, saved.idempotencyKey)
  return reply(
    {
      status: 'created',
      mode: siteMode(),
      number: saved.number,
      crm,
      subscribed: saved.subscribed,
    },
    saved.repeated ? 200 : 201,
  )
}
