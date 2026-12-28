import type { Payload } from 'payload'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { dayToDate } from '@/domain/launchSync.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { launchPeople } from './launchPeople'
import { orderEvents, orderNotices, untold } from './orderLetters'

const options = { overrideAccess: true, depth: 0 } as const
/** Возвраты и переводы старше — уже не новость. */
const RECENT_DAYS = 60

/** Группы, о переменах которых оплатившие ещё не знают. */
export async function untoldLaunches(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'launches',
    where: {
      and: [
        { changes: { exists: true } },
        {
          or: [
            { end: { greater_than_equal: dayToDate(astanaToday()) } },
            { start: { greater_than_equal: dayToDate(astanaToday()) } },
          ],
        },
      ],
    },
    sort: 'start',
    pagination: false,
    ...options,
  })
  const found = await Promise.all(
    docs
      .filter((launch) => Array.isArray(launch.changes) && launch.changes.length > 0)
      .map(async (launch) => ({
        launch,
        people: (await launchPeople(payload, launch)).filter(
          (person) => person.pending && person.held,
        ).length,
      })),
  )
  return found.filter(({ people }) => people > 0)
}

/** Заказы с переводом или возвратом, о которых клиенту ещё не сказали. */
export async function untoldOrders(payload: Payload) {
  const since = new Date(Date.now() - RECENT_DAYS * 86_400_000).toISOString()
  const { docs: refunds } = await payload.find({
    collection: 'order-payments',
    where: {
      and: [
        { what: { equals: 'refund' } },
        { state: { equals: 'active' } },
        { createdAt: { greater_than: since } },
      ],
    },
    pagination: false,
    ...options,
  })
  const idOf = (mark: OrderPayment) =>
    mark.order && typeof mark.order === 'object' ? mark.order.id : (mark.order ?? 0)
  const { docs: orders } = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { mode: { equals: siteMode() } },
        {
          or: [
            { id: { in: refunds.map(idOf) } },
            { and: [{ transfers: { exists: true } }, { updatedAt: { greater_than: since } }] },
          ],
        },
      ],
    },
    sort: '-updatedAt',
    pagination: false,
    ...options,
  })
  const notices = await orderNotices(
    payload,
    orders.map((order) => order.id),
  )
  return orders.flatMap((order: Order) => {
    const own = refunds.filter((mark) => idOf(mark) === order.id)
    const events = orderEvents(order, own).filter((event) => untold(event, notices).length > 0)
    return events.length ? [{ order, events }] : []
  })
}
