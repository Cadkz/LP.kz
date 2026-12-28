import type { Payload } from 'payload'
import { clientLetter, type LetterBlock } from '@/domain/clientLetter.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { googleCalendarLink } from '@/domain/eventCalendar.mjs'
import { lastPayDay, untilText } from '@/domain/invoiceTime.mjs'
import { dateToDay, dayToDate } from '@/domain/launchSync.mjs'
import { linkText } from '@/domain/lessonLink.mjs'
import { isLive } from '@/domain/orderPlaces.mjs'
import { astanaClock, dueReminders, reminded } from '@/domain/reminders.mjs'
import type { Launch, Order } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { formatKzt } from '../format'
import { mailConfigured, sendMail } from '../mail'
import {
  cabinetAddress,
  centerAddress,
  lessonEvent,
  lessonLink,
  lessonRows,
  onlyBooked,
  startTimeText,
} from './lessons'

const options = { overrideAccess: true, depth: 0 } as const

type Item = NonNullable<Order['items']>[number]
type Sent = Record<string, string>

const relId = (value: Item['launch']) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Кому письмо: покупатель и слушатели с почтой, без повторов. */
function recipients(order: Order, item: Item) {
  const all = [order.buyer.email, ...(item.listeners ?? []).map((person) => person.email)]
  return [...new Set(all.filter((email): email is string => Boolean(email?.includes('@'))))]
}

/** Остаток видит только покупатель: слушателям — сотрудникам или друзьям — чужой долг не пишем. */
function groups(order: Order, item: Item, kind: 'day' | 'soon') {
  const all = recipients(order, item)
  const left = kind === 'day' ? (order.leftToPay ?? 0) : 0
  if (!left) return [{ to: all, left: 0 }]
  return [
    { to: all.filter((email) => email === order.buyer.email), left },
    { to: all.filter((email) => email !== order.buyer.email), left: 0 },
  ]
}

function letter(
  kind: 'day' | 'soon',
  order: Order,
  item: Item,
  launch: Launch,
  address: string | null,
  cabinetUrl: string | null,
  left = 0,
) {
  const at = startTimeText(launch.time)
  const when = kind === 'day' ? 'Завтра' : 'Сегодня'
  const link = lessonLink(order, launch)
  const offline = launch.format === 'offline'
  // Те же слова, что в письме об оплате: ссылка — в кабинете (аудит 28.12.2026, № 39).
  const place = linkText({
    cabinet: Boolean(cabinetUrl),
    booked: onlyBooked(order),
    link: Boolean(link),
  })
  const blocks: LetterBlock[] = [
    { kind: 'title', text: `${when}${at ? ` ${at}` : ''} — первое занятие` },
    { kind: 'facts', title: item.courseTitle, rows: lessonRows(launch, address) },
  ]
  if (!offline && link) blocks.push({ kind: 'button', label: 'Войти в Zoom', url: link })
  if (!offline && place) blocks.push({ kind: 'text', text: place })
  if (!offline && !link && cabinetUrl)
    blocks.push({ kind: 'button', label: 'Открыть личный кабинет', url: cabinetUrl })
  if (left > 0)
    blocks.push({
      kind: 'text',
      text: `Осталось доплатить ${formatKzt(left)} ${untilText(lastPayDay(dateToDay(launch.start), astanaToday()))}. Если уже оплатили, ничего делать не нужно. Нужен счёт или есть вопрос — ответьте на это письмо.`,
    })
  blocks.push({
    kind: 'text',
    text: offline
      ? 'Возьмите с собой ноутбук, если договаривались заниматься на своём.'
      : 'Подключитесь за 5–10 минут до начала, чтобы проверить звук и камеру.',
  })
  if (kind === 'day')
    blocks.push({
      kind: 'links',
      title: 'Добавить в календарь',
      items: [
        {
          label: 'Google Календарь',
          url: googleCalendarLink(lessonEvent(order, { item, launch }, address, cabinetUrl)),
        },
      ],
    })
  blocks.push({
    kind: 'small',
    lines: [
      'Не получается прийти — ответьте на это письмо, менеджер подскажет, как быть.',
      `Номер заказа: ${order.number}.`,
    ],
  })
  return {
    subject: `${when}${at ? ` ${at.replace(' по времени Астаны', '')}` : ''} начинается курс «${item.courseTitle}»`,
    ...clientLetter(blocks),
  }
}

/**
 * Напоминания о старте (GROWTH 5): тем, чья оплата пришла (картой или отметил менеджер), — накануне (с 8:00) и в день старта
 * за 2 часа до начала. Отметка ставится до отправки: два запуска планировщика не пришлют дважды.
 */
export async function sendReminders(payload: Payload, now: Date) {
  if (!mailConfigured()) return 0
  const { day } = astanaClock(now)
  const [y, m, d] = day.split('-').map(Number)
  const tomorrow = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + 1))
    .toISOString()
    .slice(0, 10)
  const { docs: launches } = await payload.find({
    collection: 'launches',
    where: {
      and: [
        { start: { in: [dayToDate(day), dayToDate(tomorrow)] } },
        { status: { not_equals: 'cancelled' } },
      ],
    },
    pagination: false,
    ...options,
  })
  if (!launches.length) return 0
  const byId = new Map(launches.map((launch) => [launch.id, launch]))
  const { docs: orders } = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { 'items.launch': { in: [...byId.keys()] } },
        // Деньги пришли картой или их отметил менеджер (Kaspi, рассрочка, счёт), заказ не закрыт.
        { received: { greater_than: 0 } },
        { moneyState: { not_in: ['closed', 'refunded'] } },
        { mode: { equals: siteMode() } },
      ],
    },
    pagination: false,
    ...options,
  })
  if (!orders.length) return 0
  const [{ address }, cabinetUrl] = await Promise.all([
    centerAddress(payload),
    cabinetAddress(payload),
  ])
  let sent = 0
  for (const order of orders) {
    const marks: Sent = { ...((order.reminders as Sent | null) ?? {}) }
    const queue: { kind: 'day' | 'soon'; item: Item; launch: Launch }[] = []
    for (const item of order.items ?? []) {
      if (!isLive(item)) continue
      const launch = byId.get(relId(item.launch) ?? 0)
      if (!launch) continue
      const start = dateToDay(launch.start)
      const due = dueReminders(
        {
          start,
          time: launch.time ?? null,
          sent: {
            day: reminded(marks, launch.id, start, 'day'),
            soon: reminded(marks, launch.id, start, 'soon'),
          },
        },
        now,
      )
      for (const kind of due) {
        marks[`${launch.id}:${start}:${kind}`] = now.toISOString()
        queue.push({ kind, item, launch })
      }
    }
    if (!queue.length) continue
    await payload.update({
      collection: 'orders',
      id: order.id,
      data: { reminders: marks },
      ...options,
    })
    for (const { kind, item, launch } of queue) {
      for (const { to, left } of groups(order, item, kind)) {
        if (!to.length) continue
        const mail = letter(kind, order, item, launch, address, cabinetUrl, left)
        const result = await sendMail({ to, ...mail })
        if (result.ok) sent += 1
      }
    }
  }
  return sent
}
