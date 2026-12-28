import type { Payload, PayloadRequest } from 'payload'
import { astanaToday, dayText, periodText, timeText } from '@/domain/courseSchedule.mjs'
import {
  googleCalendarLink,
  icsFile,
  type LessonEvent,
  parseLessonTime,
} from '@/domain/eventCalendar.mjs'
import { payUntil } from '@/domain/invoiceTime.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { LINK_AFTER_PAY, LINK_IN_CABINET } from '@/domain/lessonLink.mjs'
import { isLive } from '@/domain/orderPlaces.mjs'
import type { Launch, Order } from '../../../payload-types'
import { siteUrl } from '../seo'

const options = { overrideAccess: true, depth: 0 } as const

type Item = NonNullable<Order['items']>[number]

/** Курс заказа с запуском, за который платят (не резерв и не заявка без даты). */
export type OrderLesson = { item: Item; launch: Launch }

const relId = (value: Item['launch']) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Группы заказа, на которые человек записан с оплатой: без отменённых и без курсов, от которых отказался. */
export async function orderLessons(
  payload: Payload,
  order: Order,
  req?: PayloadRequest,
): Promise<OrderLesson[]> {
  const items = (order.items ?? []).filter((item) => isLive(item) && relId(item.launch))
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

/** Все группы, за которые платят по этому заказу, отменили: брать деньги не за что. */
export async function groupGone(payload: Payload, order: Order) {
  const planned = (order.items ?? []).some((item) => isLive(item) && relId(item.launch))
  return planned && (await orderLessons(payload, order)).length === 0
}

/**
 * До какого дня доплатить остаток — «10 января 2027» (аудит 28.12.2026, № 3): по нынешнему старту
 * группы, тем же правилом, что в корзине. Курсы с разными стартами или срок прошёл — null.
 */
export const orderUntil = (lessons: OrderLesson[], today = astanaToday()) =>
  payUntil(
    lessons.map(({ item, launch }) => ({ start: dateToDay(launch.start), rest: item.rest })),
    today,
  )

/** То же сразу для многих заказов (кабинет): номер заказа → дата. Оплаченные целиком не считаем. */
export async function ordersUntil(payload: Payload, orders: Iterable<Order>) {
  const owing = [...orders].filter((order) => (order.leftToPay ?? 0) > 0)
  const dates = await Promise.all(
    owing.map(async (order) => [order.id, orderUntil(await orderLessons(payload, order))] as const),
  )
  return new Map(dates)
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
  cabinetUrl: string | null,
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
        : cabinetUrl
          ? `${booked ? LINK_AFTER_PAY : LINK_IN_CABINET}: ${cabinetUrl}`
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

/** Адрес личного кабинета для писем; кабинет выключен — null. */
export async function cabinetAddress(payload: Payload) {
  const { enabled } = await payload.findGlobal({
    slug: 'cabinet-settings',
    overrideAccess: true,
    depth: 0,
  })
  return enabled ? `${siteUrl()}/cabinet` : null
}

/** Адрес центра из «Контакты и подвал». */
export async function centerAddress(payload: Payload) {
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  return { address: settings.address?.trim() || null, email: settings.email || null }
}

/** Файл .ics во вложении и ссылки на Google Календарь для первого занятия каждого курса. */
export function calendarParts(
  order: Order,
  lessons: OrderLesson[],
  address: string | null,
  cabinetUrl: string | null,
) {
  if (!lessons.length) return { links: [], attachment: null }
  const events = lessons.map((lesson) => lessonEvent(order, lesson, address, cabinetUrl))
  return {
    links: events.map((event, index) => ({
      label:
        events.length > 1
          ? `Google Календарь, ${lessons[index]?.item.courseTitle ?? 'курс'}`
          : 'Google Календарь',
      url: googleCalendarLink(event),
    })),
    attachment: {
      filename: 'invite.ics',
      content: Buffer.from(icsFile(events, new Date()), 'utf8'),
      contentType: 'text/calendar; charset=utf-8; method=PUBLISH',
    },
  }
}

const weekdayText = (day: string) =>
  new Date(`${day}T12:00:00.000Z`).toLocaleDateString('ru-RU', { weekday: 'long', timeZone: 'UTC' })

/** Строки карточки курса в письме: когда, во сколько, где, кто ведёт. Пустого не пишем. */
export function lessonRows(
  launch: Launch,
  address: string | null,
  trainer: string | null = null,
): [string, string][] {
  const start = dateToDay(launch.start)
  const end = dateToDay(launch.end) || start
  const today = astanaToday()
  const rows: [string, string | null][] = [
    [
      'Даты',
      `${periodText({ start, end } as never, today)}${launch.days ? `, занятий: ${launch.days}` : ''}`,
    ],
    ['Первое занятие', `${weekdayText(start)}, ${dayText(start, today)}`],
    ['Время', launch.time ? timeText(launch.time) : null],
    ['Где', launch.format === 'offline' ? lessonPlace(launch, address, null) : 'Онлайн в Zoom'],
    ['Тренер', trainer],
  ]
  return rows.filter((row): row is [string, string] => Boolean(row[1]))
}

/** Имена тренеров по запускам: номер запуска → имя. */
export async function launchTrainers(payload: Payload, launches: Launch[]) {
  const idOf = (launch: Launch) =>
    launch.trainer && typeof launch.trainer === 'object' ? launch.trainer.id : launch.trainer
  const ids = [...new Set(launches.map(idOf).filter((id): id is number => typeof id === 'number'))]
  if (!ids.length) return new Map<number, string>()
  const { docs } = await payload.find({
    collection: 'trainers',
    where: { id: { in: ids } },
    pagination: false,
    ...options,
  })
  const names = new Map(docs.map((doc) => [doc.id, doc.title]))
  return new Map(
    launches.flatMap((launch) => {
      const name = names.get(idOf(launch) ?? 0)
      return name ? [[launch.id, name] as const] : []
    }),
  )
}

/** «в 19:00 по времени Астаны» или пусто. */
export function startTimeText(time: string | null | undefined) {
  const parsed = parseLessonTime(time)
  if (!parsed) return ''
  const hh = String(Math.floor(parsed.start / 60)).padStart(2, '0')
  const mm = String(parsed.start % 60).padStart(2, '0')
  return `в ${hh}:${mm} по времени Астаны`
}
