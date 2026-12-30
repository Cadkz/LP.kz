import config from '@payload-config'
import { getPayload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { clientHash } from '@/lib/clientHash'
import { restoreDraft, saveDraft } from '@/lib/sales/drafts'

const globalStore = globalThis as { __draftLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__draftLimiter ??= createRateLimiter({ limit: 20, windowMs: 60_000 })
const limiter = globalStore.__draftLimiter

const headers = { 'Cache-Control': 'no-store' }

/**
 * Черновик корзины (брошенная корзина, GROWTH 3): браузер сохраняет курсы и контакты, как только
 * вписан телефон. Ответ всегда короткий — покупателю об этом знать не нужно.
 */
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    return Response.json({ ok: false }, { status: 415, headers })
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return Response.json({ ok: false }, { status: 429, headers })
  const text = await request.text()
  if (text.length > 20_000) return Response.json({ ok: false }, { status: 413, headers })
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return Response.json({ ok: false }, { status: 400, headers })
  }
  const payload = await getPayload({ config })
  const result = await saveDraft(payload, body, hash)
  return Response.json(
    { ok: result === 'saved' },
    { status: result === 'saved' ? 200 : 422, headers },
  )
}

/** Ссылка «продолжить оформление» из письма: корзина по ключу. */
export async function GET(request: Request) {
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return Response.json(
      { error: 'Слишком много запросов. Подождите минуту.' },
      { status: 429, headers },
    )
  const token = new URL(request.url).searchParams.get('token') ?? ''
  const payload = await getPayload({ config })
  const draft = await restoreDraft(payload, token)
  if (!draft) return Response.json({ error: 'Корзина не найдена' }, { status: 404, headers })
  return Response.json(draft, { headers })
}
