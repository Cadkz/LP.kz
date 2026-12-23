import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import {
  CODE_ATTEMPTS,
  CODE_PAUSE_MS,
  CODE_TTL_MS,
  CODES_PER_HOUR,
  CODES_PER_HOUR_IP,
  CODES_PER_HOUR_TOTAL,
  type CodePurpose,
  codeLetter,
  DEVICES_MAX,
  NEWCOMERS_PER_HOUR,
  NEWCOMERS_PER_HOUR_IP,
  SESSION_TTL_MS,
} from '@/domain/cabinetCode.mjs'
import { siteMode } from '../courseRequest'
import { sendMail } from '../mail'

const options = { overrideAccess: true, depth: 0 } as const
const HOUR_MS = 3600_000

const drizzle = (payload: Payload) => (payload.db as unknown as PostgresAdapter).drizzle

/** Отпечаток кода: привязан к почте и секрету сайта — из копии базы код не восстановить. */
const codeHash = (email: string, code: string) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')
    .update(`cabinet-code:${email}:${code}`)
    .digest('hex')

const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')

/** Почта уже известна сайту: ученик кабинета или группы, покупатель заказа. */
async function knownEmail(payload: Payload, email: string) {
  const [students, members, orders] = await Promise.all([
    payload.count({
      collection: 'students',
      where: { 'emails.email': { equals: email } },
      overrideAccess: true,
    }),
    payload.count({
      collection: 'group-members',
      where: { email: { equals: email } },
      overrideAccess: true,
    }),
    payload.count({
      collection: 'orders',
      where: { and: [{ 'buyer.email': { equals: email } }, { mode: { equals: siteMode() } }] },
      overrideAccess: true,
    }),
  ])
  return students.totalDocs + members.totalDocs + orders.totalDocs > 0
}

export type CodeRequest =
  | { status: 'ok'; code: string; deliver: () => Promise<void> }
  | { status: 'wait' | 'limit' | 'busy' }

/**
 * Новый код на почту. Письмо уходит на любую почту: регистрация открыта всем (17.12.2026). До этого
 * незнакомой почте сайт писал «отправили», а письма не было — человек ждал зря. Само письмо —
 * `deliver`, его отправляют после ответа. `code` — только для проверки на тестовом сайте.
 */
export async function requestCode(
  payload: Payload,
  email: string,
  clientHash: string,
  purpose: CodePurpose = 'signup',
): Promise<CodeRequest> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const now = Date.now()
  const hourAgo = new Date(now - HOUR_MS).toISOString()
  const newcomer = !(await knownEmail(payload, email))
  const status = await drizzle(payload).transaction(async (tx) => {
    // Замок на почте: два нажатия сразу не пришлют два письма.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`cabinet:${email}`}))`)
    const { rows } = await tx.execute(sql`
      select
        count(*) filter (where email = ${email}) as total,
        count(*) filter (where email = ${email} and client_hash = ${clientHash}) as own,
        count(*) filter (where client_hash = ${clientHash}) as client,
        count(*) filter (where newcomer) as newcomers,
        count(*) filter (where newcomer and client_hash = ${clientHash}) as own_newcomers,
        max(created_at) filter (where email = ${email} and used_at is null) as last
      from student_codes
      where created_at > ${hourAgo}`)
    const found = rows[0] as Record<
      'total' | 'own' | 'client' | 'newcomers' | 'own_newcomers' | 'last',
      string | null
    >
    // Пауза — только пока прежний код не использован: после регистрации «Забыли пароль?» сразу
    // пришлёт новый, а не промолчит.
    if (found.last && now - new Date(found.last).getTime() < CODE_PAUSE_MS) return 'wait' as const
    if (
      Number(found.total) >= CODES_PER_HOUR_TOTAL ||
      Number(found.own) >= CODES_PER_HOUR ||
      (clientHash && Number(found.client) >= CODES_PER_HOUR_IP)
    )
      return 'limit' as const
    if (
      newcomer &&
      (Number(found.newcomers) >= NEWCOMERS_PER_HOUR ||
        (clientHash && Number(found.own_newcomers) >= NEWCOMERS_PER_HOUR_IP))
    )
      return 'busy' as const
    await tx.execute(sql`
      insert into student_codes (email, code_hash, attempts, expires_at, client_hash, newcomer)
      values (${email}, ${codeHash(email, code)}, 0, ${new Date(now + CODE_TTL_MS).toISOString()}, ${clientHash}, ${newcomer})`)
    return 'ok' as const
  })
  if (status !== 'ok') return { status }
  return {
    status,
    code,
    deliver: async () => {
      await sendMail({ to: [email], ...codeLetter(code, purpose) })
    },
  }
}

/**
 * Проверка кода: действует только последний присланный, пять попыток, один раз. Попытка списывается
 * до сравнения одним запросом — перебор в несколько потоков больше попыток не даёт.
 * Этим же кодом ученик подтверждает вторую почту.
 */
export async function codeFits(payload: Payload, email: string, code: string) {
  const db = drizzle(payload)
  const { rows } = await db.execute(sql`
    update student_codes set attempts = attempts + 1
    where id = (select id from student_codes where email = ${email} order by id desc limit 1)
      and used_at is null and expires_at > now() and attempts < ${CODE_ATTEMPTS}
    returning id, code_hash`)
  const row = rows[0] as { id: number; code_hash: string } | undefined
  if (!row) return false
  const given = Buffer.from(codeHash(email, code))
  const stored = Buffer.from(row.code_hash)
  if (given.length !== stored.length || !timingSafeEqual(given, stored)) return false
  const used = await db.execute(
    sql`update student_codes set used_at = now() where id = ${row.id} and used_at is null returning id`,
  )
  if (!used.rows.length) return false
  return true
}

/** Вход по верному коду — ключ для cookie; код не подошёл — null. */
export async function checkCode(payload: Payload, email: string, code: string) {
  if (!(await codeFits(payload, email, code))) return null
  return startSession(payload, email)
}

/**
 * Новый вход ученика: ключ для cookie, в базе — только его отпечаток. Сверх `DEVICES_MAX`
 * закрывается самый давний вход; считаем по всем почтам человека. Замок — на первой его почте:
 * два входа в одну секунду предел не обойдут.
 */
export async function startSession(payload: Payload, email: string) {
  const token = randomBytes(32).toString('hex')
  const { docs } = await payload.find({
    collection: 'students',
    where: { 'emails.email': { equals: email } },
    limit: 1,
    ...options,
  })
  const emails = [...new Set([email, ...(docs[0]?.emails ?? []).map((row) => row.email)])].sort()
  const now = new Date()
  const until = new Date(now.getTime() + SESSION_TTL_MS).toISOString()
  const own = sql.join(
    emails.map((item) => sql`${item}`),
    sql`, `,
  )
  await drizzle(payload).transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext(${`cabinet-session:${emails[0] ?? email}`}))`,
    )
    await tx.execute(sql`
      insert into student_sessions (email, token_hash, expires_at, updated_at, created_at)
      values (${email}, ${tokenHash(token)}, ${until}, ${now.toISOString()}, ${now.toISOString()})`)
    await tx.execute(sql`
      delete from student_sessions where email in (${own}) and id not in (
        select id from student_sessions
        where email in (${own}) and expires_at > ${now.toISOString()}
        order by id desc limit ${DEVICES_MAX})`)
  })
  return token
}

/** Почта вошедшего ученика по ключу из cookie. */
export async function sessionEmail(payload: Payload, token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null
  const { docs } = await payload.find({
    collection: 'student-sessions',
    where: {
      and: [
        { tokenHash: { equals: tokenHash(token) } },
        { expiresAt: { greater_than: new Date().toISOString() } },
      ],
    },
    limit: 1,
    ...options,
  })
  return docs[0]?.email ?? null
}

export async function endSession(payload: Payload, token: string) {
  await payload.delete({
    collection: 'student-sessions',
    where: { tokenHash: { equals: tokenHash(token) } },
    ...options,
  })
}

/** Пароль сменили — закрываются все прежние входы человека (на чужом компьютере тоже). */
export async function endAllSessions(payload: Payload, emails: string[]) {
  if (!emails.length) return
  await payload.delete({
    collection: 'student-sessions',
    where: { email: { in: emails } },
    ...options,
  })
}

/** Планировщик: старые коды (через сутки), ошибки пароля и истёкшие входы не храним. */
export async function cleanLogins(payload: Payload, now: Date) {
  const day = new Date(now.getTime() - 24 * HOUR_MS).toISOString()
  const db = drizzle(payload)
  const codes = await db.execute(sql`delete from student_codes where created_at < ${day}`)
  const sessions = await db.execute(
    sql`delete from student_sessions where expires_at < ${now.toISOString()}`,
  )
  const fails = await db.execute(
    sql`delete from student_password_fails where expires_at < ${now.toISOString()}`,
  )
  return (codes.rowCount ?? 0) + (sessions.rowCount ?? 0) + (fails.rowCount ?? 0)
}
