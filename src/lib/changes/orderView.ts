import type { Payload } from 'payload'
import { isLive, seatList } from '@/domain/orderPlaces.mjs'
import type { Order } from '../../../payload-types'
import { formatDateTime } from '../format'
import { mailReady } from './notices'
import { type OrderEventView, orderLettersView } from './orderLetters'
import { readTransfers, scheduleText } from './transfer'

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

export type OrderCourseView = {
  id: string
  title: string
  launch: number
  /** Группа сейчас, а не при оформлении. */
  when: string
  seats: { key: string; name: string }[]
  price: number | null
}

/** Блок «Группа и письма» в карточке заказа. */
export type OrderChangesView = {
  courses: OrderCourseView[]
  /** Заказ закрыт или деньги вернули — переводить некого. */
  movable: boolean
  refused: string[]
  history: string[]
  events: OrderEventView[]
  mail: boolean
}

async function courses(payload: Payload, order: Order): Promise<OrderCourseView[]> {
  const items = (order.items ?? []).filter((item) => isLive(item) && relId(item.launch))
  if (!items.length) return []
  const { docs } = await payload.find({
    collection: 'launches',
    where: { id: { in: items.map((item) => relId(item.launch) ?? 0) } },
    pagination: false,
    overrideAccess: true,
    depth: 0,
  })
  const byId = new Map(docs.map((launch) => [launch.id, launch]))
  return items.flatMap((item) => {
    const launch = byId.get(relId(item.launch) ?? 0)
    if (!launch || !item.id) return []
    return [
      {
        id: item.id,
        title: item.courseTitle,
        launch: launch.id,
        when: `${scheduleText(launch)}${launch.status === 'cancelled' ? ' — группа отменена' : ''}`,
        seats: seatList([item]).map(({ key, name }) => ({ key, name })),
        price: item.price ?? null,
      },
    ]
  })
}

export async function orderChangesView(
  payload: Payload,
  orderId: number,
  note: unknown,
): Promise<OrderChangesView | null> {
  const order = await payload.findByID({
    collection: 'orders',
    id: orderId,
    disableErrors: true,
    overrideAccess: true,
    depth: 0,
  })
  if (!order) return null
  return {
    courses: await courses(payload, order),
    movable: !order.closedAt && order.moneyState !== 'refunded',
    refused: (order.items ?? [])
      .filter((item) => item.refusedAt)
      .map((item) => {
        const names = (item.listeners ?? []).map((person) => person.name).join(', ')
        return `${item.courseTitle}${names ? ` (${names})` : ''} — отказ ${formatDateTime(item.refusedAt)}`
      }),
    history: readTransfers(order)
      .toReversed()
      .map(
        (row) =>
          `${formatDateTime(row.at)}: ${row.from.was} → ${row.to.text}${row.people.length ? ` (${row.people.join(', ')})` : ''}. Перевёл: ${row.by}`,
      ),
    events: (await orderLettersView(payload, orderId, note)) ?? [],
    mail: mailReady(),
  }
}
