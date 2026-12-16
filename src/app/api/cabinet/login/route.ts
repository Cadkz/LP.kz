import config from '@payload-config'
import { after } from 'next/server'
import { getPayload } from 'payload'
import { isEmail, normalizeEmail } from '@/domain/cabinet.mjs'
import { readCode, SESSION_TTL_MS } from '@/domain/cabinetCode.mjs'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { reply, sameOrigin } from '@/lib/adminApi'
import { checkCode, requestCode } from '@/lib/cabinet/login'
import { STUDENT_COOKIE, secureCookie } from '@/lib/cabinet/viewer'
import { clientHash } from '@/lib/clientHash'
import { mailConfigured } from '@/lib/mail'

const globalStore = globalThis as { __cabinetLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__cabinetLimiter ??= createRateLimiter({ limit: 30, windowMs: 10 * 60_000 })
const limiter = globalStore.__cabinetLimiter

const BAD_CODE =
  'Код не подошёл или его срок вышел. Проверьте последнее письмо или запросите новый код.'

/**
 * Вход ученика: почта → код → cookie. Ответ на почту одинаков, есть она у нас или нет: письмо
 * уходит уже после ответа и только известной почте.
 */
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json') || !sameOrigin(request))
    return reply({ error: 'Некорректный запрос' }, 400)
  const payload = await getPayload({ config })
  const settings = await payload.findGlobal({
    slug: 'cabinet-settings',
    overrideAccess: true,
    depth: 0,
  })
  if (!settings.enabled) return reply({ error: 'Страница не найдена' }, 404)
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return reply({ error: 'Слишком много попыток. Подождите 10 минут.' }, 429)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const email = normalizeEmail(body?.email)
  if (!isEmail(email))
    return reply({ error: 'Проверьте почту: нужен адрес вида name@mail.kz' }, 400)

  if (body?.step === 'send') {
    if (!mailConfigured())
      return reply(
        { error: 'Вход сейчас не работает: письма не отправляются. Позвоните нам.' },
        503,
      )
    const result = await requestCode(payload, email, hash)
    if (result.status === 'limit')
      return reply({ error: 'Слишком много писем с кодом. Попробуйте через час.' }, 429)
    // Минута ещё не прошла: прежний код действует, второе письмо не шлём.
    if (result.status === 'ok')
      after(() =>
        result
          .deliver()
          .catch((error) => console.error('Личный кабинет: письмо с кодом не ушло', error)),
      )
    return reply({ ok: true })
  }

  if (body?.step !== 'check') return reply({ error: 'Некорректный запрос' }, 400)
  const code = readCode(body.code)
  if (!code) return reply({ error: 'В коде 6 цифр.' }, 400)
  const token = await checkCode(payload, email, code)
  if (!token) return reply({ error: BAD_CODE }, 400)
  const response = reply({ ok: true })
  response.headers.append(
    'Set-Cookie',
    `${STUDENT_COOKIE}=${token}; Path=/; Max-Age=${SESSION_TTL_MS / 1000}; HttpOnly; SameSite=Lax${secureCookie() ? '; Secure' : ''}`,
  )
  return response
}
