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
  codeLetter,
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

/** Почта есть в группах или у покупателя заказа. Наружу этот ответ не выходит. */
async function knownEmail(payload: Payload, email: string) {
  const [members, orders] = await Promise.all([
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
  return members.totalDocs + orders.totalDocs > 0
}

export type CodeRequest =
  | { status: 'ok'; deliver: () => Promise<void> }
  | { status: 'wait' | 'limit' }

/**
 * Новый код на почту. Пределы одинаковы для любой почты, и ответ тоже: есть она у нас или нет,
 * видно только по письму. Само письмо — `deliver`, его отправляют после ответа: иначе по времени
 * ответа было бы понятно, известна ли почта.
 */
export async function requestCode(
  payload: Payload,
  email: string,
  clientHash: string,
): Promise<CodeRequest> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
  const now = Date.now()
  const hourAgo = new Date(now - HOUR_MS).toISOString()
  const status = await drizzle(payload).transaction(async (tx) => {
    // Замок на почте: два нажатия сразу не пришлют два письма.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`cabinet:${email}`}))`)
    const { rows } = await tx.execute(sql`
      select
        count(*) filter (where email = ${email}) as total,
        count(*) filter (where email = ${email} and client_hash = ${clientHash}) as own,
        count(*) filter (where client_hash = ${clientHash}) as client,
        max(created_at) filter (where email = ${email}) as last
      from student_codes
      where created_at > ${hourAgo} and (email = ${email} or client_hash = ${clientHash})`)
    const found = rows[0] as Record<'total' | 'own' | 'client' | 'last', string | null>
    if (found.last && now - new Date(found.last).getTime() < CODE_PAUSE_MS) return 'wait' as const
    if (
      Number(found.total) >= CODES_PER_HOUR_TOTAL ||
      Number(found.own) >= CODES_PER_HOUR ||
      (clientHash && Number(found.client) >= CODES_PER_HOUR_IP)
    )
      return 'limit' as const
    await tx.execute(sql`
      insert into student_codes (email, code_hash, attempts, expires_at, client_hash)
      values (${email}, ${codeHash(email, code)}, 0, ${new Date(now + CODE_TTL_MS).toISOString()}, ${clientHash})`)
    return 'ok' as const
  })
  if (status !== 'ok') return { status }
  return {
    status,
    deliver: async () => {
      if (await knownEmail(payload, email)) await sendMail({ to: [email], ...codeLetter(code) })
    },
  }
}

/**
 * Проверка кода: действует только последний присланный, пять попыток, один раз. Попытка списывается
 * до сравнения одним запросом — перебор в несколько потоков больше попыток не даёт.
 * Верно — ключ входа для cookie.
 */
export async function checkCode(payload: Payload, email: string, code: string) {
  const db = drizzle(payload)
  const { rows } = await db.execute(sql`
    update student_codes set attempts = attempts + 1
    where id = (select id from student_codes where email = ${email} order by id desc limit 1)
      and used_at is null and expires_at > now() and attempts < ${CODE_ATTEMPTS}
    returning id, code_hash`)
  const row = rows[0] as { id: number; code_hash: string } | undefined
  if (!row) return null
  const given = Buffer.from(codeHash(email, code))
  const stored = Buffer.from(row.code_hash)
  if (given.length !== stored.length || !timingSafeEqual(given, stored)) return null
  const used = await db.execute(
    sql`update student_codes set used_at = now() where id = ${row.id} and used_at is null returning id`,
  )
  if (!used.rows.length) return null
  const token = randomBytes(32).toString('hex')
  await payload.create({
    collection: 'student-sessions',
    data: {
      email,
      tokenHash: tokenHash(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
    },
    ...options,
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

/** Планировщик: старые коды (через сутки) и истёкшие входы не храним. */
export async function cleanLogins(payload: Payload, now: Date) {
  const day = new Date(now.getTime() - 24 * HOUR_MS).toISOString()
  const db = drizzle(payload)
  const codes = await db.execute(sql`delete from student_codes where created_at < ${day}`)
  const sessions = await db.execute(
    sql`delete from student_sessions where expires_at < ${now.toISOString()}`,
  )
  return (codes.rowCount ?? 0) + (sessions.rowCount ?? 0)
}
