import config from '@payload-config'
import { getPayload } from 'payload'
import { normalizeCart } from '@/domain/cart.mjs'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { quoteCart } from '@/lib/cart'
import { clientHash } from '@/lib/clientHash'

const globalStore = globalThis as { __cartQuoteLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__cartQuoteLimiter ??= createRateLimiter({ limit: 60, windowMs: 60_000 })
const limiter = globalStore.__cartQuoteLimiter

/**
 * Пересчёт корзины: браузер присылает только адреса курсов, ID запусков, места и «полностью /
 * бронь» — сервер отвечает строками с ценами, путями, бронью и рассрочкой из базы и говорит, что
 * изменилось (курс сняли, запуск прошёл, появились даты).
 */
export async function POST(request: Request) {
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return Response.json({ error: 'Слишком много запросов. Подождите минуту.' }, { status: 429 })
  const text = await request.text()
  if (text.length > 8000)
    return Response.json(
      { error: 'Слишком длинный текст. Сократите его и отправьте ещё раз.' },
      { status: 413 },
    )
  let body: { items?: unknown; promo?: unknown }
  try {
    body = JSON.parse(text)
  } catch {
    return Response.json(
      { error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' },
      { status: 400 },
    )
  }
  const payload = await getPayload({ config })
  const {
    courses: _courses,
    promoId: _promoId,
    ...quote
  } = await quoteCart(payload, normalizeCart(body.items), body.promo)
  return Response.json(quote, { headers: { 'Cache-Control': 'no-store' } })
}
