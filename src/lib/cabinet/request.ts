import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { reply, sameOrigin } from '../adminApi'
import { clientHash } from '../clientHash'

const MAX_BODY = 4000
const globalStore = globalThis as { __cabinetActions?: ReturnType<typeof createRateLimiter> }
globalStore.__cabinetActions ??= createRateLimiter({ limit: 40, windowMs: 10 * 60_000 })
const limiter = globalStore.__cabinetActions

/** Действие ученика в кабинете: JSON, со своей страницы, не слишком часто. Кто это — проверяют дальше. */
export async function cabinetRequest(
  request: Request,
  /** Предел запроса; больше обычного — только у фото. */
  maxBody = MAX_BODY,
): Promise<
  { payload: Payload; data: Record<string, unknown>; hash: string } | { error: Response }
> {
  if (!request.headers.get('content-type')?.startsWith('application/json') || !sameOrigin(request))
    return {
      error: reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400),
    }
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return { error: reply({ error: 'Слишком много попыток. Подождите 10 минут.' }, 429) }
  const text = await request.text()
  if (text.length > maxBody)
    return {
      error: reply({ error: 'Слишком длинный текст. Сократите его и отправьте ещё раз.' }, 413),
    }
  try {
    const data: unknown = JSON.parse(text)
    if (data && typeof data === 'object' && !Array.isArray(data))
      return {
        payload: await getPayload({ config }),
        data: data as Record<string, unknown>,
        hash,
      }
  } catch {
    // Ответ ниже.
  }
  return { error: reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400) }
}
