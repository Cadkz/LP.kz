import config from '@payload-config'
import { getPayload } from 'payload'
import { normalizeCart } from '@/domain/cart.mjs'
import { normalizePhone } from '@/domain/phone.mjs'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { reply } from '@/lib/adminApi'
import { getViewer } from '@/lib/cabinet/viewer'
import { clientHash } from '@/lib/clientHash'
import { findSameOrder, readKnown } from '@/lib/sameOrder'

const globalStore = globalThis as { __cartSameLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__cartSameLimiter ??= createRateLimiter({ limit: 30, windowMs: 60_000 })
const limiter = globalStore.__cartSameLimiter

/**
 * Не оформлял ли человек этот курс раньше (аудит 28.12.2026, № 14). Только подсказка: заказ оформляется в
 * любом случае. Чужой заказ узнать нельзя: нужен ключ заказа из этого браузера и его телефон или свой вход
 * в кабинет. Во всех остальных случаях ответ один — «нет».
 */
export async function POST(request: Request) {
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed) return reply({ order: null }, 429)
  const text = await request.text()
  if (text.length > 8000) return reply({ order: null }, 413)
  let body: { items?: unknown; known?: unknown; phone?: unknown } | null
  try {
    body = JSON.parse(text)
  } catch {
    return reply({ order: null }, 400)
  }
  const order = await findSameOrder(await getPayload({ config }), {
    entries: normalizeCart(body?.items),
    known: readKnown(body?.known),
    phone: normalizePhone(body?.phone),
    viewer: await getViewer(),
  })
  return reply({ order })
}
