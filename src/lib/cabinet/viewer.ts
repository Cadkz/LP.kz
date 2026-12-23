import { createHmac, timingSafeEqual } from 'node:crypto'
import config from '@payload-config'
import { cookies, headers } from 'next/headers'
import { notFound, redirect } from 'next/navigation'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'
import type { Student } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { cms } from '../payload'
import { sessionEmail } from './login'
import { findStudent, studentEmails } from './students'

/** Вход ученика. Имя и вид ключа — не те, что у админки (payload-token): админка его не понимает. */
export const STUDENT_COOKIE = 'lp-student'
/** «Посмотреть как ученик»: чей кабинет открыт. Без входа в админку ничего не даёт. */
export const PREVIEW_COOKIE = 'lp-cabinet-view'
export const PREVIEW_TTL_S = 2 * 3600

/**
 * Чей кабинет показываем: по почтам человека, а у слушателя без почты — по его записи в группе.
 * `email` — с которой вошли, `emails` — все его почты. Пример `empty` — новичок без курсов.
 */
export type Subject =
  | { kind: 'email'; email: string; emails: string[] }
  | { kind: 'member'; id: number }
  | { kind: 'example'; empty?: boolean }

export type Viewer = {
  subject: Subject
  /** Смотрит сотрудник: менять и платить нельзя, наверху полоса «вы смотрите как ученик». */
  preview: boolean
  /** Запись зарегистрированного ученика; в просмотре её может не быть. */
  student: Student | null
}

export const secureCookie = () => process.env.NODE_ENV === 'production'

/** Cookie входа ученика: 30 дней, недоступна скриптам страницы. */
export const sessionCookie = (token: string, maxAgeS: number) =>
  `${STUDENT_COOKIE}=${token}; Path=/; Max-Age=${maxAgeS}; HttpOnly; SameSite=Lax${secureCookie() ? '; Secure' : ''}`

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
 * Проверка до включения (17.12.2026): кабинет выключен, но тот, кто сам вошёл в админку, может
 * пройти вход и регистрацию как обычный человек. Для всех остальных страниц кабинета нет.
 */
export const cabinetTesting = cache(async () => {
  if (await cabinetEnabled()) return false
  return (await cabinetStaff(await getPayload({ config }), await headers())) !== null
})

export const cabinetOpen = async () => (await cabinetEnabled()) || (await cabinetTesting())

/**
 * Код на экране вместо письма: только тестовая копия сайта, кабинет выключен, смотрит сотрудник.
 * Так регистрацию проверяют на выдуманных людях с выдуманными почтами.
 */
export const showsTestCode = async () => siteMode() === 'demo' && (await cabinetTesting())

/** Почта вошедшего по коду; регистрации у него может ещё не быть. */
const enteredEmail = cache(async () => {
  const token = (await cookies()).get(STUDENT_COOKIE)?.value
  if (!token || !(await cabinetOpen())) return null
  return sessionEmail(await getPayload({ config }), token)
})

/**
 * Кто смотрит кабинет. Просмотр сотрудника действует, только пока он сам вошёл в админку, — cookie
 * просмотра без этого бесполезна. Ученик — по своему входу, после регистрации и только при
 * включённом кабинете.
 */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const jar = await cookies()
  const payload = await getPayload({ config })
  const subject = readPreview(jar.get(PREVIEW_COOKIE)?.value)
  if (subject && (await cabinetStaff(payload, await headers()))) {
    if (subject.kind !== 'email') return { subject, preview: true, student: null }
    const student = await findStudent(payload, subject.email)
    const emails = studentEmails(student, subject.email)
    return { subject: { ...subject, emails }, preview: true, student }
  }
  const email = await enteredEmail()
  const student = email ? await findStudent(payload, email) : null
  if (!email || !student) return null
  return {
    subject: { kind: 'email', email, emails: studentEmails(student, email) },
    preview: false,
    student,
  }
})

/** Вошёл по коду, но ещё не зарегистрирован: почта, на которую пришёл код. */
export async function getNewcomer() {
  return (await getViewer()) ? null : enteredEmail()
}

/** Был вход на этом устройстве, но его закрыли: вошли ещё на двух или сменили пароль. */
export async function sessionClosed() {
  return Boolean((await cookies()).get(STUDENT_COOKIE)?.value) && !(await enteredEmail())
}

/** Для страниц кабинета: выключен — страницы нет; не вошёл — на вход. */
export async function requireViewer(): Promise<Viewer> {
  const viewer = await getViewer()
  if (viewer) return viewer
  if (!(await cabinetOpen())) notFound()
  redirect('/cabinet')
}
