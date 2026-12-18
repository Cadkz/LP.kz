import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import {
  PASSWORD_FAILS,
  PASSWORD_FAILS_IP,
  PASSWORD_FAILS_WINDOW_MS,
} from '@/domain/cabinetCode.mjs'
import type { Student } from '../../../payload-types'
import { endAllSessions, startSession } from './login'

/**
 * Пароль ученика (18.12.2026). Хранится только отпечаток scrypt с солью: из копии базы пароль не
 * узнать. Поле `passwordHash` скрыто — его не отдаёт ни админка, ни API; читает только этот файл.
 */

const N = 16384
const R = 8
const P = 1
const KEY = 64

function derive(password: string, salt: Buffer, n = N, r = R, p = P) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password.normalize('NFC'),
      salt,
      KEY,
      { N: n, r, p, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  )
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const key = await derive(password, salt)
  return `scrypt:${N}:${R}:${P}:${salt.toString('base64')}:${key.toString('base64')}`
}

/** Пустой или чужого вида отпечаток — не подходит. Время ответа то же: считаем всё равно. */
export async function passwordFits(password: string, stored: string | null | undefined) {
  const [kind, n, r, p, salt, key] = (stored ?? '').split(':')
  const real = kind === 'scrypt' && salt && key
  const expected = real ? Buffer.from(key, 'base64') : Buffer.alloc(KEY)
  const given = await derive(
    password,
    real ? Buffer.from(salt, 'base64') : Buffer.alloc(16),
    real ? Number(n) : N,
    real ? Number(r) : R,
    real ? Number(p) : P,
  )
  return Boolean(real) && given.length === expected.length && timingSafeEqual(given, expected)
}

const drizzle = (payload: Payload) => (payload.db as unknown as PostgresAdapter).drizzle

/** Ученик по почте — вместе со скрытым отпечатком пароля. */
async function studentWithPassword(payload: Payload, email: string) {
  const { docs } = await payload.find({
    collection: 'students',
    where: { 'emails.email': { equals: email } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  return docs[0] ?? null
}

/**
 * Ошибка записывается заранее, под замком на почте: десять одновременных попыток не обойдут
 * предел. Подошёл пароль — запись удаляется. null — вход по паролю для этой почты пока закрыт.
 */
async function reserveFail(payload: Payload, email: string, clientHash: string) {
  const now = new Date()
  return drizzle(payload).transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`cabinet-password:${email}`}))`)
    const { rows } = await tx.execute(sql`
      select
        count(*) filter (where email = ${email}) as own,
        count(*) filter (where client_hash = ${clientHash}) as client
      from student_password_fails
      where expires_at > ${now.toISOString()}`)
    const found = rows[0] as { own: string; client: string }
    if (
      Number(found.own) >= PASSWORD_FAILS ||
      (clientHash && Number(found.client) >= PASSWORD_FAILS_IP)
    )
      return null
    const until = new Date(now.getTime() + PASSWORD_FAILS_WINDOW_MS).toISOString()
    const inserted = await tx.execute(sql`
      insert into student_password_fails (email, expires_at, client_hash, updated_at, created_at)
      values (${email}, ${until}, ${clientHash}, ${now.toISOString()}, ${now.toISOString()})
      returning id`)
    return (inserted.rows[0] as { id: number }).id
  })
}

export type PasswordLogin = { status: 'ok'; token: string } | { status: 'wrong' | 'locked' }

/**
 * Вход «почта + пароль». Неизвестная почта и неверный пароль отвечают одинаково: по ответу нельзя
 * узнать, есть ли у почты кабинет.
 */
export async function passwordLogin(
  payload: Payload,
  email: string,
  password: string,
  clientHash: string,
): Promise<PasswordLogin> {
  const fail = await reserveFail(payload, email, clientHash)
  if (fail === null) return { status: 'locked' }
  const student = await studentWithPassword(payload, email)
  if (!(await passwordFits(password, student?.passwordHash))) return { status: 'wrong' }
  await drizzle(payload).execute(sql`delete from student_password_fails where id = ${fail}`)
  return { status: 'ok', token: await startSession(payload, email) }
}

/**
 * Новый пароль: после регистрации, «Забыли пароль?» или в профиле. Прежние входы закрываются, а
 * ошибки пароля по почтам человека забываются — вход снова открыт. Ключ — для нового входа.
 */
export async function setPassword(
  payload: Payload,
  student: Student,
  password: string,
  email: string,
) {
  const emails = (student.emails ?? []).map((row) => row.email)
  await payload.update({
    collection: 'students',
    id: student.id,
    data: { passwordHash: await hashPassword(password), passwordSetAt: new Date().toISOString() },
    overrideAccess: true,
    depth: 0,
  })
  await endAllSessions(payload, emails)
  if (emails.length)
    await payload.delete({
      collection: 'student-password-fails',
      where: { email: { in: emails } },
      overrideAccess: true,
    })
  return startSession(payload, email)
}

/** Профиль: нынешний пароль подходит? Пароля ещё не было — менять можно без него. */
export async function currentPasswordFits(payload: Payload, student: Student, password: string) {
  const full = await payload.findByID({
    collection: 'students',
    id: student.id,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  if (!full.passwordHash) return true
  return passwordFits(password, full.passwordHash)
}
