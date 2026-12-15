import type { Payload, PayloadRequest } from 'payload'
import { type MarkMethod, orderMoney } from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'

const options = { overrideAccess: true, depth: 0 } as const

/** Все отметки менеджера по заказу, новые сверху. */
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

const active = (marks: OrderPayment[]) => marks.filter((mark) => mark.state === 'active')

/** Чем платили по действующим отметкам. */
export const paidMethods = (marks: OrderPayment[]): MarkMethod[] =>
  active(marks).map((mark) => mark.method)

/** Последняя отменённая отметка была возвратом денег, а не ошибкой. */
function refunded(marks: OrderPayment[]) {
  const last = marks
    .filter((mark) => mark.state === 'cancelled')
    .sort((a, b) => String(b.cancelledAt).localeCompare(String(a.cancelledAt)))[0]
  return last?.cancelKind === 'refund'
}

/** Сколько пришло, сколько осталось и состояние — по заказу и его отметкам. */
export const moneyOf = (order: Order, marks: OrderPayment[]) =>
  orderMoney(order, {
    marked: active(marks).reduce((sum, mark) => sum + mark.amount, 0),
    refunded: refunded(marks),
    closed: Boolean(order.closedAt),
  })

/**
 * Записать изменения заказа вместе с пересчитанными деньгами. Вызывать только под замком
 * (withOrder): `patch` — что меняется (ответ банка, закрытие), отметки читаются заново.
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
