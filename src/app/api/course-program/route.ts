import { timingSafeEqual } from 'node:crypto'
import config from '@payload-config'
import { getPayload } from 'payload'
import { validateRequest } from '@/domain/courseRequest.mjs'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { clientHash } from '@/lib/clientHash'
import { saveCourseRequest } from '@/lib/courseRequest'
import { passToCrm } from '@/lib/crm/pass'
import { mailConfigured, sendMail } from '@/lib/mail'
import { programFileName, programKey, programModel, programPath } from '@/lib/sales/program'
import { type ProgramModel, renderProgram } from '@/lib/sales/programPdf'

export const maxDuration = 30

const globalStore = globalThis as { __programLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__programLimiter ??= createRateLimiter({ limit: 10, windowMs: 60_000 })
const limiter = globalStore.__programLimiter

const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/

function reply(body: Record<string, unknown>, status: number) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}

/** PDF программы на почту, если её вписали. Не вышло — не страшно: ссылка на PDF уже есть. */
async function mailProgram(model: ProgramModel, slug: string, email: string) {
  if (!mailConfigured()) return false
  try {
    const pdf = await renderProgram(model)
    const result = await sendMail({
      to: [email],
      subject: `Программа курса «${model.title}»`,
      text: [
        'Здравствуйте!',
        '',
        `Во вложении — программа курса «${model.title}».`,
        ...(model.launches[0] ? [`Ближайшая группа: ${model.launches[0].name}.`] : []),
        `Записаться и посмотреть цену: ${model.url}`,
        '',
        'Есть вопросы — ответьте на это письмо, менеджер поможет подобрать группу.',
        '',
        'Учебный центр «Лайн-Практик», l-p.kz',
      ].join('\n'),
      attachments: [
        { filename: programFileName(slug), content: pdf, contentType: 'application/pdf' },
      ],
    })
    return result.ok
  } catch (error) {
    console.error('Программа курса: письмо не отправлено', error)
    return false
  }
}

/**
 * «Скачать программу курса» за контакт (GROWTH 9): имя и телефон (почта — по желанию) → заявка
 * «Программа курса» лидом в Битрикс24 → ссылка на PDF; если вписана почта — PDF ещё и письмом.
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
  if (text.length > 4000)
    return reply(
      { status: 'bad_request', error: 'Слишком длинный текст. Сократите его и отправьте ещё раз.' },
      413,
    )
  let body: Record<string, unknown>
  try {
    body = JSON.parse(text)
  } catch {
    return reply(
      { status: 'bad_request', error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' },
      400,
    )
  }
  const checked = validateRequest({ ...body, kind: 'program', launch: null, seats: null })
  if (!checked.ok) return reply({ status: 'invalid', errors: checked.errors }, 422)
  const slug = checked.value.course
  if (!slug) return reply({ status: 'invalid', errors: { form: 'Не выбран курс' } }, 422)

  const payload = await getPayload({ config })
  const model = await programModel(slug)
  if (!model) return reply({ status: 'invalid', errors: { form: 'Курс не найден' } }, 422)
  const saved = await saveCourseRequest(payload, checked.value, hash)
  if (saved === 'rate_limited')
    return reply(
      {
        status: 'rate_limited',
        error: 'С этого телефона за час было много заявок. Попробуйте позже.',
      },
      429,
    )
  if (saved === 'no_course')
    return reply({ status: 'invalid', errors: { form: 'Курс не найден' } }, 422)
  if (!saved.repeated) await passToCrm(payload, saved.idempotencyKey)
  const mailed =
    !saved.repeated && checked.value.email
      ? await mailProgram(model, slug, checked.value.email)
      : false
  return reply({ status: 'created', url: programPath(slug), mailed }, saved.repeated ? 200 : 201)
}

/** PDF программы по ссылке из ответа формы: /api/course-program?c=<курс>&key=<ключ>. */
export async function GET(request: Request) {
  const url = new URL(request.url)
  const slug = url.searchParams.get('c') ?? ''
  const key = Buffer.from(url.searchParams.get('key') ?? '')
  const expected = Buffer.from(SLUG.test(slug) ? programKey(slug) : '-')
  if (!SLUG.test(slug) || key.length !== expected.length || !timingSafeEqual(key, expected))
    return new Response('Ссылка устарела. Откройте страницу курса и скачайте программу ещё раз.', {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    })
  const model = await programModel(slug)
  if (!model) return new Response('Курс не найден', { status: 404 })
  const pdf = await renderProgram(model)
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${programFileName(slug)}"`,
      'Cache-Control': 'private, max-age=3600',
      'X-Robots-Tag': 'noindex',
    },
  })
}
