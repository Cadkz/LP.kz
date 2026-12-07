import config from '@payload-config'
import { getPayload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { clientHash } from '@/lib/clientHash'
import { type CourseEvent, countCourseEvent } from '@/lib/courseStats'

const globalStore = globalThis as { __courseEventLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__courseEventLimiter ??= createRateLimiter({ limit: 30, windowMs: 60_000 })
const limiter = globalStore.__courseEventLimiter

/** Что может прислать браузер. «Заказали» считает только сервер при оформлении заказа. */
const EVENTS: readonly CourseEvent[] = ['view', 'peek', 'add']
const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/

/**
 * Счётчик интереса к курсу (решение 07.12): страницу открыли → нажали «Показать цену» → положили
 * в корзину. Ответ всегда 204: посетителю нечего ждать, ошибки — только в журнал сервера.
 */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed) return done
  const text = await request.text()
  if (text.length > 500) return done
  let body: { course?: unknown; event?: unknown }
  try {
    body = JSON.parse(text)
  } catch {
    return done
  }
  const event = EVENTS.find((item) => item === body.event)
  const slug = typeof body.course === 'string' && SLUG.test(body.course) ? body.course : null
  if (!event || !slug) return done
  const payload = await getPayload({ config })
  const { docs } = await payload.find({
    collection: 'courses',
    where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { slug: true },
  })
  const course = docs[0]
  if (course) await countCourseEvent(payload, course.id, event)
  return done
}
