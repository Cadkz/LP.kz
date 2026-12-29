import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
} from 'payload'
import { dayToDate } from '@/domain/launchSync.mjs'
import {
  type checkProfile,
  namelessSeat,
  personKey,
  STUDENT_CONSENT_LABEL,
  STUDENT_CONSENT_VERSION,
  STUDENT_EMAILS_MAX,
  STUDENT_NEWS_LABEL,
  studentConsentPoints,
} from '@/domain/student.mjs'
import type { Student } from '../../../payload-types'
import { loadRequisites } from '../invoice'
import { hashPassword } from './password'

const options = { overrideAccess: true, depth: 0 } as const

/** Ученик по любой из его почт. */
export async function findStudent(payload: Payload, email: string): Promise<Student | null> {
  const { docs } = await payload.find({
    collection: 'students',
    where: { 'emails.email': { equals: email } },
    limit: 1,
    ...options,
  })
  return docs[0] ?? null
}

export const studentEmails = (student: Student | null, email: string) => [
  ...new Set([email, ...(student?.emails ?? []).map((row) => row.email)]),
]

/**
 * Имя для формы регистрации: из группы или заказа на эту почту. На одной почте записаны разные
 * люди — не подсказываем: угадали бы чужое.
 */
export async function knownName(payload: Payload, email: string) {
  const [members, orders] = await Promise.all([
    payload.find({
      collection: 'group-members',
      where: { email: { equals: email } },
      limit: 50,
      ...options,
    }),
    payload.find({
      collection: 'orders',
      where: {
        and: [{ 'buyer.email': { equals: email } }, { 'buyer.type': { equals: 'person' } }],
      },
      limit: 50,
      ...options,
    }),
  ])
  const names = [
    ...members.docs.map((member) => member.name),
    ...orders.docs.map((order) => order.buyer.name),
  ].filter((name) => !namelessSeat(name))
  return new Set(names.map(personKey)).size === 1 ? (names[0] ?? '') : ''
}

/** Пункты согласия с названием и БИН центра из «Реквизитов для счёта». */
export async function consentPoints(payload: Payload) {
  const { requisites } = await loadRequisites(payload)
  return studentConsentPoints(requisites)
}

/** Регистрация. Два нажатия разом второй записи не создают: почта в базе уникальна. */
export async function registerStudent(
  payload: Payload,
  email: string,
  { name, news, password }: { name: string; news: boolean; password: string },
) {
  const existing = await findStudent(payload, email)
  if (existing) return existing
  const [points, passwordHash] = await Promise.all([consentPoints(payload), hashPassword(password)])
  try {
    return await payload.create({
      collection: 'students',
      data: {
        name,
        email,
        emails: [{ email }],
        news,
        passwordHash,
        passwordSetAt: new Date().toISOString(),
        consent: {
          at: new Date().toISOString(),
          version: STUDENT_CONSENT_VERSION,
          text: [STUDENT_CONSENT_LABEL, ...points, ...(news ? [STUDENT_NEWS_LABEL] : [])].join(
            '\n',
          ),
        },
      },
      ...options,
    })
  } catch (error) {
    const made = await findStudent(payload, email)
    if (made) return made
    throw error
  }
}

export async function saveProfile(
  payload: Payload,
  student: Student,
  { name, phone, city, birthday, news }: ReturnType<typeof checkProfile>['value'],
) {
  await payload.update({
    collection: 'students',
    id: student.id,
    data: {
      name,
      phone: phone || null,
      city: city || null,
      birthday: birthday ? dayToDate(birthday) : null,
      news,
    },
    ...options,
  })
}

export type LinkResult = 'ok' | 'limit' | 'taken'

/**
 * Вторая почта, подтверждённая кодом. У неё уже есть свой кабинет с одной этой почтой — кабинеты
 * объединяются в нынешний; почт там несколько — не трогаем, решает сотрудник. Согласие остаётся
 * нынешнего ученика: он и есть владелец обеих почт.
 */
export async function linkEmail(
  payload: Payload,
  student: Student,
  email: string,
): Promise<LinkResult> {
  const req = await createLocalReq({ context: { merging: true } }, payload)
  const owner = await initTransaction(req)
  try {
    const result = await link(payload, student.id, email, req)
    if (owner) await (result === 'ok' ? commitTransaction(req) : killTransaction(req))
    return result
  } catch (error) {
    if (owner) await killTransaction(req)
    throw error
  }
}

async function link(
  payload: Payload,
  id: number,
  email: string,
  req: Awaited<ReturnType<typeof createLocalReq>>,
): Promise<LinkResult> {
  const mine = await payload.findByID({ collection: 'students', id, req, ...options })
  const emails = mine.emails ?? []
  if (emails.some((row) => row.email === email)) return 'ok'
  if (emails.length >= STUDENT_EMAILS_MAX) return 'limit'
  const { docs } = await payload.find({
    collection: 'students',
    where: { 'emails.email': { equals: email } },
    limit: 1,
    req,
    ...options,
  })
  const other = docs[0]
  if (other && (other.emails?.length ?? 0) > 1) return 'taken'
  if (other) await payload.delete({ collection: 'students', id: other.id, req, ...options })
  await payload.update({
    collection: 'students',
    id,
    data: {
      emails: [...emails, { email }],
      phone: mine.phone || other?.phone,
      city: mine.city || other?.city,
      birthday: mine.birthday || other?.birthday,
      avatar: mine.avatar || other?.avatar,
      pastCourses: [
        ...(mine.pastCourses ?? []),
        ...(other?.pastCourses ?? []).map(({ title, when, certificate }) => ({
          title,
          when,
          certificate,
        })),
      ],
    },
    req,
    ...options,
  })
  return 'ok'
}
