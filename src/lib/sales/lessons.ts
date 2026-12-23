import type { Payload, PayloadRequest } from 'payload'
import { periodText, timeText } from '@/domain/courseSchedule.mjs'
import {
  googleCalendarLink,
  icsFile,
  type LessonEvent,
  parseLessonTime,
} from '@/domain/eventCalendar.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import type { Launch, Order } from '../../../payload-types'

const options = { overrideAccess: true, depth: 0 } as const

type Item = NonNullable<Order['items']>[number]

/** Курс заказа с запуском, за который платят (не резерв и не заявка без даты). */
export type OrderLesson = { item: Item; launch: Launch }

const relId = (value: Item['launch']) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Запуски заказа, на которые человек записан с оплатой. */
export async function orderLessons(
  payload: Payload,
  order: Order,
  req?: PayloadRequest,
): Promise<OrderLesson[]> {
  const items = (order.items ?? []).filter(
    (item) => (item.path === 'pay' || item.path === 'confirm') && relId(item.launch),
  )
  const ids = [...new Set(items.map((item) => relId(item.launch)).filter((id) => id !== null))]
  if (!ids.length) return []
  const { docs } = await payload.find({
    collection: 'launches',
    where: { id: { in: ids } },
    pagination: false,
    req,
    ...options,
  })
  const byId = new Map(docs.map((doc) => [doc.id, doc]))
  return items.flatMap((item) => {
    const launch = byId.get(relId(item.launch) ?? 0)
    return launch && launch.status !== 'cancelled' ? [{ item, launch }] : []
  })
}

/** Внесли бронь, остаток ещё не оплачен. */
export const onlyBooked = (order: Order) => (order.leftToPay ?? 0) > 0

/** Ссылка на занятие для писем. Бронь — ещё не оплата курса: до полной оплаты её не отдаём. */
export const lessonLink = (order: Order, launch: Launch) =>
  onlyBooked(order) ? null : launch.lessonLink?.trim() || null

/** Где занятие: ссылка Zoom из запуска, адрес центра для очных, иначе — «онлайн». */
export function lessonPlace(launch: Launch, address: string | null, link: string | null) {
  if (launch.format === 'offline')
    return address ? `Учебный центр «Лайн-Практик», ${address}` : 'Учебный центр «Лайн-Практик»'
  return link ?? 'Онлайн (Zoom)'
}

/** Событие календаря для первого занятия курса. */
export function lessonEvent(
  order: Order,
  { item, launch }: OrderLesson,
  address: string | null,
): LessonEvent {
  const start = dateToDay(launch.start)
  const end = dateToDay(launch.end) || start
  const booked = onlyBooked(order)
  const link = lessonLink(order, launch)
  const details = [
    `Курс «${item.courseTitle}», учебный центр «Лайн-Практик».`,
    `Даты курса: ${periodText({ start, end } as never)}${launch.days ? `, занятий: ${launch.days}` : ''}.`,
    launch.time ? `Время: ${timeText(launch.time)}.` : '',
    launch.format === 'offline'
      ? `Адрес: ${address ?? 'уточнит менеджер'}.`
      : link
        ? `Ссылка на занятие: ${link}`
        : booked
          ? 'Ссылка на занятие откроется после полной оплаты.'
          : 'Ссылку на занятие пришлём перед стартом.',
    `Заказ ${order.number}. Вопросы — ответом на письмо или по телефону центра.`,
  ]
    .filter(Boolean)
    .join('\n')
  return {
    uid: `${order.number}-${launch.id}@l-p.kz`,
    title: `Курс «${item.courseTitle}» — первое занятие`,
    day: start,
    time: launch.time ?? null,
    details,
    location: lessonPlace(launch, address, link),
  }
}

/** Адрес центра из «Контакты и подвал». */
export async function centerAddress(payload: Payload) {
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  return { address: settings.address?.trim() || null, email: settings.email || null }
}

/** Вложение .ics и строки «Добавить в календарь» для письма. */
export function calendarParts(order: Order, lessons: OrderLesson[], address: string | null) {
  if (!lessons.length) return { lines: [] as string[], attachment: null }
  const events = lessons.map((lesson) => lessonEvent(order, lesson, address))
  const lines = [
    'Добавить первое занятие в календарь:',
    ...events.map((event, index) =>
      events.length > 1
        ? `${index + 1}) ${lessons[index]?.item.courseTitle}: ${googleCalendarLink(event)}`
        : `Google Календарь: ${googleCalendarLink(event)}`,
    ),
    'Для Outlook, iPhone и Яндекс Календаря — откройте файл invite.ics во вложении.',
  ]
  return {
    lines,
    attachment: {
      filename: 'invite.ics',
      content: Buffer.from(icsFile(events, new Date()), 'utf8'),
      contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
    },
  }
}

/** «в 19:00 по времени Астаны» или пусто. */
export function startTimeText(time: string | null | undefined) {
  const parsed = parseLessonTime(time)
  if (!parsed) return ''
  const hh = String(Math.floor(parsed.start / 60)).padStart(2, '0')
  const mm = String(parsed.start % 60).padStart(2, '0')
  return `в ${hh}:${mm} по времени Астаны`
}
