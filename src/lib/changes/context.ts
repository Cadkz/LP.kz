import type { Payload } from 'payload'
import { toContacts } from '@/domain/contacts.mjs'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { lastPayDay, untilText } from '@/domain/invoiceTime.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { linkText } from '@/domain/lessonLink.mjs'
import type { Launch, Order } from '../../../payload-types'
import { formatKzt } from '../format'
import type { MailMessage } from '../mail'
import {
  cabinetAddress,
  calendarParts,
  launchTrainers,
  lessonLink,
  lessonRows,
  type OrderLesson,
  onlyBooked,
} from '../sales/lessons'
import { siteUrl } from '../seo'

/** То, что одинаково во всех письмах о переменах: адреса, телефон, почта центра. */
export async function letterContext(payload: Payload) {
  const [settings, cabinetUrl] = await Promise.all([
    payload.findGlobal({ slug: 'site-settings', depth: 0 }),
    cabinetAddress(payload),
  ])
  return {
    address: settings.address?.trim() || null,
    phone: toContacts(settings).callPhone?.label ?? null,
    replyTo: settings.email || undefined,
    cabinetUrl,
    refundUrl: `${siteUrl()}/about/refund`,
  }
}
export type LetterContext = Awaited<ReturnType<typeof letterContext>>

/** Расписание группы, ссылка на занятие, остаток и календарь — для письма о переносе и о переводе. */
export async function lessonParts(
  payload: Payload,
  context: LetterContext,
  launch: Launch,
  lesson: { order: Order; item: OrderLesson['item'] } | null,
  payer: boolean,
) {
  const today = astanaToday()
  const start = dateToDay(launch.start)
  const trainer = (await launchTrainers(payload, [launch])).get(launch.id) ?? null
  const booked = lesson ? onlyBooked(lesson.order) : false
  const link = lesson ? lessonLink(lesson.order, launch) : launch.lessonLink?.trim() || null
  const left = lesson?.order.leftToPay ?? 0
  const calendar = lesson
    ? calendarParts(
        lesson.order,
        [{ item: lesson.item, launch }],
        context.address,
        context.cabinetUrl,
      )
    : { links: [], attachment: null }
  return {
    startText: dayText(start, today),
    rows: [
      ...lessonRows(launch, context.address, trainer),
      ...(link && launch.format !== 'offline'
        ? [['Ссылка на занятие', link] as [string, string]]
        : []),
    ],
    link:
      launch.format === 'offline'
        ? null
        : linkText({ cabinet: Boolean(context.cabinetUrl), booked, link: Boolean(link) }) || null,
    left:
      payer && left > 0
        ? `Осталось оплатить ${formatKzt(left)} ${untilText(lastPayDay(start, today))}.`
        : null,
    calendar: calendar.links,
    attachments: calendar.attachment ? [calendar.attachment] : undefined,
  }
}

/** Письмо одному человеку: ответ — на почту центра. */
export const toMail = (
  email: string,
  letter: { subject: string; text: string; html: string },
  context: LetterContext,
  attachments?: MailMessage['attachments'],
): MailMessage => ({ to: [email], ...letter, replyTo: context.replyTo, attachments })

/** Письмо для показа сотруднику: адрес в календарь — несколько строк знаков, прячем его. */
export const previewText = (text: string) =>
  text.replace(/https:\/\/calendar\.google\.com\/\S+/g, '(ссылка)')

const NOTE_MAX = 500

/** Пояснение менеджера в письме: по желанию, в несколько строк. */
export const readNote = (value: unknown) =>
  typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim().slice(0, NOTE_MAX) : ''
