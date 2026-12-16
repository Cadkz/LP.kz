import { createHmac, timingSafeEqual } from 'node:crypto'
import config from '@payload-config'
import { cookies, headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'
import { cms } from '../payload'
import { sessionEmail } from './login'

/** Вход ученика. Имя и вид ключа — не те, что у админки (payload-token): админка его не понимает. */
export const STUDENT_COOKIE = 'lp-student'
/** «Посмотреть как ученик»: чей кабинет открыт. Без входа в админку ничего не даёт. */
export const PREVIEW_COOKIE = 'lp-cabinet-view'
export const PREVIEW_TTL_S = 2 * 3600

/** Чей кабинет показываем: по почте, а у слушателя без почты — по его записи в группе. */
export type Subject =
  | { kind: 'email'; email: string }
  | { kind: 'member'; id: number }
  | { kind: 'example' }

export type Viewer = {
  subject: Subject
  /** Смотрит сотрудник: менять и платить нельзя, наверху полоса «вы смотрите как ученик». */
  preview: boolean
}

export const secureCookie = () => process.env.NODE_ENV === 'production'

const sign = (body: string) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')
    .update(`cabinet-view:${body}`)
    .digest('base64url')

/** Значение cookie просмотра: кто и до какого времени, с подписью сайта. */
export function previewValue(subject: Subject) {
  const body = Buffer.from(
    JSON.stringify({ subject, until: Date.now() + PREVIEW_TTL_S * 1000 }),
  ).toString('base64url')
  return `${body}.${sign(body)}`
}

function readPreview(value: string | undefined): Subject | null {
  const [body, mark] = (value ?? '').split('.')
  if (!body || !mark) return null
  const a = Buffer.from(mark)
  const b = Buffer.from(sign(body))
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
    subject: Subject
    until: number
  }
  return data.until > Date.now() ? data.subject : null
}

/** Администратор или редактор админки: им открыт просмотр чужого кабинета. */
export async function cabinetStaff(payload: Payload, requestHeaders: Headers) {
  const { user } = await payload.auth({ headers: requestHeaders })
  return user?.role === 'admin' || user?.role === 'editor' ? user : null
}

/** Кабинет включён для посетителей (переключатель в админке). */
export const cabinetEnabled = cache(async () => {
  const payload = await cms()
  const settings = await payload.findGlobal({
    slug: 'cabinet-settings',
    overrideAccess: true,
    depth: 0,
  })
  return settings.enabled === true
})

/**
 * Кто смотрит кабинет. Просмотр сотрудника действует, только пока он сам вошёл в админку, — cookie
 * просмотра без этого бесполезна. Ученик — по своему входу и только при включённом кабинете.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const jar = await cookies()
  const payload = await getPayload({ config })
  const subject = readPreview(jar.get(PREVIEW_COOKIE)?.value)
  if (subject && (await cabinetStaff(payload, await headers()))) return { subject, preview: true }
  const token = jar.get(STUDENT_COOKIE)?.value
  if (!token || !(await cabinetEnabled())) return null
  const email = await sessionEmail(payload, token)
  return email ? { subject: { kind: 'email', email }, preview: false } : null
})

/** Для страниц кабинета: выключен — страницы нет; не вошёл — на вход. */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer()
  if (viewer) return viewer
  if (!(await cabinetEnabled())) notFound()
  redirect('/cabinet')
}
