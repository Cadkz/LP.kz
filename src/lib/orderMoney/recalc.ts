import type { Payload, PayloadRequest } from 'payload'
import { MARK_METHODS, type MarkMethod, orderMoney, type Refund } from '@/domain/orderMoney.mjs'
import { refusedAll } from '@/domain/orderPlaces.mjs'
import type { Order, OrderPayment } from '../../../payload-types'

const options = { overrideAccess: true, depth: 0 } as const

/** Все отметки менеджера и возвраты по заказу, новые сверху. */
export async function loadMarks(payload: Payload, orderId: number, req?: PayloadRequest) {
  const { docs } = await payload.find({
    collection: 'order-payments',
    where: { order: { equals: orderId } },
    sort: '-createdAt',
    pagination: false,
    req,
    ...options,
  })
  return docs
}

export const isRefund = (mark: OrderPayment) => mark.what === 'refund'

/** Действующие отметки об оплате — без возвратов. */
export const activeMarks = (marks: OrderPayment[]) =>
  marks.filter((mark) => mark.state === 'active' && !isRefund(mark))

/** Действующие возвраты. */
export const activeRefunds = (marks: OrderPayment[]) =>
  marks.filter((mark) => mark.state === 'active' && isRefund(mark))

const isMark = (method: OrderPayment['method']): method is MarkMethod => method in MARK_METHODS

/** Чем платили по действующим отметкам. */
export const paidMethods = (marks: OrderPayment[]): MarkMethod[] =>
  activeMarks(marks)
    .map((mark) => mark.method)
    .filter(isMark)

/** Последняя отменённая отметка была возвратом денег, а не ошибкой (так отмечали до 28.12.2026). */
function refunded(marks: OrderPayment[]) {
  const last = marks
    .filter((mark) => mark.state === 'cancelled' && !isRefund(mark))
    .sort((a, b) => String(b.cancelledAt).localeCompare(String(a.cancelledAt)))[0]
  return last?.cancelKind === 'refund'
}

/** Клиент отказался от всего заказа: все курсы отмечены, у заказов до корзины — сам возврат. */
const leftAll = (order: Order, refunds: OrderPayment[]) =>
  order.items?.length ? refusedAll(order.items) : refunds.some((mark) => mark.place === 'leave')

const toRefund = (mark: OrderPayment): Refund => ({
  amount: mark.amount,
  method: mark.method,
  place: mark.place ?? null,
  waived: mark.waived ?? 0,
})

/** Сколько пришло, сколько осталось и состояние — по заказу, отметкам и возвратам. */
export const moneyOf = (order: Order, marks: OrderPayment[]) =>
  orderMoney(order, {
    marked: activeMarks(marks).reduce((sum, mark) => sum + mark.amount, 0),
    refunded: refunded(marks),
    closed: Boolean(order.closedAt),
    refunds: activeRefunds(marks).map(toRefund),
    left: leftAll(order, activeRefunds(marks)),
  })

/**
 * Записать деньги в заказ: изменения (`patch`) и пересчитанные итоги — вместе. Итог всегда считается
 * заново по карте и отметкам, а не прибавляется к прежнему.
 */
export async function saveMoney(
  payload: Payload,
  order: Order,
  patch: Partial<Order>,
  req: PayloadRequest,
) {
  const next = { ...order, ...patch }
  const money = moneyOf(next, await loadMarks(payload, order.id, req))
  await payload.update({
    collection: 'orders',
    id: order.id,
    data: { ...patch, ...money },
    req,
    ...options,
  })
  return { order: { ...next, ...money } as Order, money }
}
