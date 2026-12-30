import config from '@payload-config'
import { after } from 'next/server'
import { getPayload, type Payload } from 'payload'
import { isEmail, normalizeEmail } from '@/domain/cabinet.mjs'
import { codePurpose, readCode, SESSION_TTL_MS } from '@/domain/cabinetCode.mjs'
import { createRateLimiter } from '@/domain/rateLimit.mjs'
import { checkPassword } from '@/domain/student.mjs'
import { reply, sameOrigin } from '@/lib/adminApi'
import { checkCode, codeFits, requestCode, startSession } from '@/lib/cabinet/login'
import { passwordLogin, setPassword } from '@/lib/cabinet/password'
import { findStudent } from '@/lib/cabinet/students'
import { cabinetOpen, sessionCookie, showsTestCode } from '@/lib/cabinet/viewer'
import { clientHash } from '@/lib/clientHash'
import { mailConfigured } from '@/lib/mail'

const globalStore = globalThis as { __cabinetLimiter?: ReturnType<typeof createRateLimiter> }
globalStore.__cabinetLimiter ??= createRateLimiter({ limit: 30, windowMs: 10 * 60_000 })
const limiter = globalStore.__cabinetLimiter

const BAD_CODE =
  'Код не подошёл или его срок вышел. Проверьте последнее письмо или запросите новый код.'
const WRONG =
  'Почта или пароль не подошли. Проверьте раскладку и Caps Lock. Не помните пароль — нажмите «Забыли пароль?».'
const LOCKED =
  'Слишком много неверных паролей. Подождите 15 минут или нажмите «Забыли пароль?» — пришлём код на почту.'

/** Ответ со входом: cookie ученика на 30 дней. */
function signedIn(token: string, body: Record<string, unknown> = {}) {
  const response = reply({ ok: true, ...body })
  response.headers.append('Set-Cookie', sessionCookie(token, SESSION_TTL_MS / 1000))
  return response
}

/** Код на почту: регистрация или «Забыли пароль?». */
async function send(payload: Payload, email: string, hash: string, purpose: unknown) {
  const testing = await showsTestCode()
  if (!mailConfigured() && !testing)
    return reply({ error: 'Вход сейчас не работает: письма не отправляются. Позвоните нам.' }, 503)
  const result = await requestCode(payload, email, hash, codePurpose(purpose))
  if (result.status === 'limit')
    return reply({ error: 'Слишком много писем с кодом. Попробуйте через час.' }, 429)
  if (result.status === 'busy')
    return reply(
      { error: 'Сейчас слишком много новых регистраций. Попробуйте через час или позвоните нам.' },
      429,
    )
  // Минута ещё не прошла: прежний код действует, второе письмо не шлём.
  if (result.status === 'ok' && mailConfigured())
    after(() =>
      result
        .deliver()
        .catch((error) => console.error('Личный кабинет: письмо с кодом не ушло', error)),
    )
  return reply({
    ok: true,
    ...(testing && result.status === 'ok' ? { testCode: result.code } : {}),
  })
}

/**
 * «Забыли пароль?»: код из письма и новый пароль одним шагом. Кабинета на эту почту ещё нет — код
 * всё равно доказал, что почта его: дальше обычная регистрация (newcomer).
 */
async function reset(payload: Payload, email: string, body: Record<string, unknown>) {
  const code = readCode(body.code)
  if (!code) return reply({ error: 'В коде 6 цифр.' }, 400)
  const errors: Record<string, string> = {}
  const password = checkPassword(body.password, email, errors)
  if (errors.password) return reply({ error: 'Проверьте поля', errors }, 422)
  if (!(await codeFits(payload, email, code))) return reply({ error: BAD_CODE }, 400)
  const student = await findStudent(payload, email)
  if (!student) return signedIn(await startSession(payload, email), { newcomer: true })
  return signedIn(await setPassword(payload, student, password, email))
}

/** Почта и пароль. */
async function password(
  payload: Payload,
  email: string,
  body: Record<string, unknown>,
  hash: string,
) {
  const value = typeof body.password === 'string' ? body.password : ''
  if (!value) return reply({ error: 'Впишите пароль.' }, 400)
  if (value.length > 200) return reply({ error: WRONG }, 400)
  const result = await passwordLogin(payload, email, value, hash)
  if (result.status === 'ok') return signedIn(result.token)
  return result.status === 'locked' ? reply({ error: LOCKED }, 429) : reply({ error: WRONG }, 400)
}

/** Код после «Получить код» при регистрации: вход есть, дальше /cabinet спросит ФИО и пароль. */
async function check(payload: Payload, email: string, body: Record<string, unknown>) {
  const code = readCode(body.code)
  if (!code) return reply({ error: 'В коде 6 цифр.' }, 400)
  const token = await checkCode(payload, email, code)
  return token ? signedIn(token) : reply({ error: BAD_CODE }, 400)
}

type Step = (
  payload: Payload,
  email: string,
  body: Record<string, unknown>,
  hash: string,
) => Promise<Response>

const STEPS: Record<string, Step> = {
  password,
  send: (payload, email, body, hash) => send(payload, email, hash, body.purpose),
  check,
  reset,
}

/**
 * Вход в кабинет (18.12.2026): почта и пароль. Код на почту — для регистрации и «Забыли пароль?».
 * На тестовой копии сотруднику код виден на экране.
 */
export async function POST(request: Request) {
  if (!request.headers.get('content-type')?.startsWith('application/json') || !sameOrigin(request))
    return reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400)
  const payload = await getPayload({ config })
  if (!(await cabinetOpen())) return reply({ error: 'Страница не найдена' }, 404)
  const hash = clientHash(request)
  if (hash && !limiter.check(hash).allowed)
    return reply({ error: 'Слишком много попыток. Подождите 10 минут.' }, 429)
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const email = normalizeEmail(body?.email)
  if (!body || !isEmail(email))
    return reply({ error: 'Проверьте почту: нужен адрес вида name@mail.kz' }, 400)

  const step =
    typeof body.step === 'string' && Object.hasOwn(STEPS, body.step) ? STEPS[body.step] : null
  return step
    ? step(payload, email, body, hash)
    : reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400)
}
