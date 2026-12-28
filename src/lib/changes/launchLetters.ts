import type { Payload } from 'payload'
import { launchLetter } from '@/domain/changeLetter.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { shortCourseTitle } from '@/domain/courseTitle.mjs'
import { changeVersion, type LaunchState } from '@/domain/launchChanges.mjs'
import { dateToDay, dayToDate } from '@/domain/launchSync.mjs'
import type { Launch } from '../../../payload-types'
import { formatDateTime } from '../format'
import type { MailMessage } from '../mail'
import { fail, type MoneyReply, type Who } from '../orderMoney/reply'
import {
  type LetterContext,
  lessonParts,
  letterContext,
  previewText,
  readNote,
  toMail,
} from './context'
import { type LaunchPerson, launchPeople } from './launchPeople'
import { deliverAll, mailReady, type Notice, noticeText, sentText, skipAll } from './notices'
import { scheduleText } from './transfer'

/** Готовое письмо для показа менеджеру. */
export type LetterPreview = { to: string; subject: string; text: string }

export type PersonLine = {
  key: string
  name: string
  contact: string
  status: string
  held: boolean
  email: boolean
  /** Ещё не знает о перемене. */
  pending: boolean
  notice: string | null
}

export type LaunchLettersView = {
  id: number
  title: string
  /** Группа сейчас: «18–29 января 2027, 19:00–20:30, онлайн» или «отменена». */
  now: string
  /** Сколько людей записано с оплатой или бронью, сколько ждут без оплаты. */
  held: number
  waiting: number
  version: string
  people: PersonLine[]
  letters: LetterPreview[]
  mail: boolean
}

async function loadLaunch(payload: Payload, id: number) {
  const launch = await payload.findByID({
    collection: 'launches',
    id,
    disableErrors: true,
    overrideAccess: true,
    depth: 1,
  })
  if (!launch) return null
  const course = launch.course && typeof launch.course === 'object' ? launch.course : null
  const title = course
    ? shortCourseTitle(course.title, course.shortTitle)
    : (launch.titleInSheet ?? 'Курс')
  const ended = (dateToDay(launch.end) || dateToDay(launch.start)) < astanaToday()
  return { launch, title, ended }
}

const wasText = (known: LaunchState) =>
  scheduleText({
    start: dayToDate(known.start),
    end: dayToDate(known.end),
    time: known.time,
    format: known.format,
  })

/** Письмо о перемене одному человеку: было — как помнит он, стало — как сейчас. */
async function letterFor(
  payload: Payload,
  context: LetterContext,
  launch: Launch,
  title: string,
  person: LaunchPerson,
  note: string,
): Promise<MailMessage | null> {
  if (!person.pending) return null
  const parts = await lessonParts(payload, context, launch, person.lesson, person.payer)
  const letter = launchLetter({
    kind: person.pending,
    title: person.lesson?.item.courseTitle ?? title,
    moved: person.known.start !== dateToDay(launch.start),
    was: wasText(person.known),
    held: person.held,
    payer: person.payer || !person.lesson,
    cabinetUrl: context.cabinetUrl,
    refundUrl: context.refundUrl,
    phone: context.phone,
    number: person.payer ? (person.lesson?.order.number ?? null) : null,
    note,
    ...parts,
  })
  const files = person.pending === 'cancel' || !person.held ? undefined : parts.attachments
  return toMail(person.email ?? '', letter, context, files)
}

const ROLES: [string, (person: LaunchPerson) => boolean][] = [
  ['Кто оформлял заказ и оплатил', (person) => person.held && person.payer],
  ['Слушатели, за которых платил другой', (person) => person.held && !person.payer],
  ['Кто ещё не оплатил', (person) => !person.held],
]

/** Кого касается перемена группы и готовый текст. Группа прошла или записи нет — null. */
export async function launchLettersView(
  payload: Payload,
  id: number,
  rawNote: unknown,
): Promise<LaunchLettersView | null> {
  const found = await loadLaunch(payload, id)
  if (!found || found.ended) return null
  const { launch, title } = found
  const people = await launchPeople(payload, launch)
  const shown = people.filter((person) => person.pending || person.notice)
  const context = await letterContext(payload)
  const note = readNote(rawNote)
  const letters: LetterPreview[] = []
  for (const [to, fits] of ROLES) {
    const sample = people.find((person) => person.pending && fits(person))
    const letter = sample && (await letterFor(payload, context, launch, title, sample, note))
    if (letter) letters.push({ to, subject: letter.subject, text: previewText(letter.text) })
  }
  return {
    id,
    title,
    now: launch.status === 'cancelled' ? 'группа отменена' : scheduleText(launch),
    held: people.filter((person) => person.held).length,
    waiting: people.filter((person) => !person.held).length,
    version: changeVersion(launch.changes),
    people: shown.map((person) => ({
      key: person.key,
      name: person.name,
      contact: [person.email ?? 'нет почты', person.phone].filter(Boolean).join(', '),
      status: person.status,
      held: person.held,
      email: Boolean(person.email),
      pending: person.pending !== null,
      notice: person.notice ? noticeText(person.notice, formatDateTime) : null,
    })),
    letters,
    mail: mailReady(),
  }
}

/** Отправить письма выбранным людям или отметить, что им сообщили сами. */
export async function tellLaunch(
  payload: Payload,
  input: { id: number; version: unknown; keys: unknown; note: unknown; skip: boolean },
  who: Who,
): Promise<MoneyReply> {
  const found = await loadLaunch(payload, input.id)
  if (!found) return fail(404, 'Группа не найдена.')
  if (found.ended) return fail(409, 'Эта группа уже закончилась — писать о переменах поздно.')
  const { launch, title } = found
  const version = changeVersion(launch.changes)
  if (!version || version !== input.version)
    return fail(409, 'Группа только что изменилась. Посмотрите новый текст и повторите.')
  const keys = new Set(Array.isArray(input.keys) ? input.keys.map(String) : [])
  const chosen = (await launchPeople(payload, launch)).filter((person) => keys.has(person.key))
  if (!chosen.length) return fail(400, 'Отметьте, кому сообщить.')
  const people = chosen.filter((person) => person.pending)
  if (!people.length) return { ok: true, message: 'Этим людям уже сообщили — второй раз не шлём.' }
  const noticeOf = (person: LaunchPerson): Notice => ({
    key: `launch:${launch.id}:${version}:${person.key}`,
    kind: person.pending ?? 'move',
    order: person.lesson?.order.id ?? null,
    launch: launch.id,
    person: person.key,
    name: person.name,
    email: person.email,
    version,
  })
  if (input.skip) {
    const done = await skipAll(payload, people.map(noticeOf), who.name)
    return { ok: true, message: `Отметили: сообщили сами — ${done}.` }
  }
  if (!mailReady()) return fail(502, 'Почта сайта не настроена — сообщите людям сами.')
  const context = await letterContext(payload)
  const note = readNote(input.note)
  const letters: { notice: Notice; letter: MailMessage }[] = []
  for (const person of people) {
    if (!person.email) continue
    const letter = await letterFor(payload, context, launch, title, person, note)
    if (letter) letters.push({ notice: noticeOf(person), letter })
  }
  if (!letters.length) return fail(400, 'У отмеченных людей нет почты — позвоните им.')
  return { ok: true, message: sentText(await deliverAll(payload, letters, who.name)) }
}
