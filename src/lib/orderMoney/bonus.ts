import { sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'
import { bonusAccount } from '@/domain/bonusAccount.mjs'
import { normalizeEmail } from '@/domain/cabinet.mjs'
import { bonusLastDay, fullPaidAt } from '@/domain/cabinetOrders.mjs'
import type { InstallmentSettings } from '@/domain/cart.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { findStudent, studentEmails } from '../cabinet/students'
import { formatKzt } from '../format'
import { loadPaymentSettings } from '../paymentSettings'
import { bonusOf } from './after'
import { sqlIn } from './lock'

const options = { overrideAccess: true, depth: 0 } as const

/** Бонусы за полностью оплаченный заказ и до какого дня они действуют; не положены — null. */
export function bonusLot(order: Order, marks: OrderPayment[], installment: InstallmentSettings) {
  if (order.moneyState !== 'paid') return null
  const { amount } = bonusOf(order, marks, installment)
  if (amount <= 0) return null
  const card = order.paymentState === 'paid' ? order.paidAt : null
  const from = dateToDay(fullPaidAt(card, marks) ?? order.updatedAt)
  return { amount, from, until: bonusLastDay(from) }
}

const orderIdOf = (mark: OrderPayment) =>
  mark.order && typeof mark.order === 'object' ? mark.order.id : mark.order

/** Отметки по заказам, разложенные по номеру заказа. */
export const marksByOrder = (marks: OrderPayment[]) => Map.groupBy(marks, orderIdOf)

/** Остаток бонусов по уже загруженным заказам человека и отметкам к ним. */
export function accountOf(
  orders: Order[],
  marks: OrderPayment[],
  installment: InstallmentSettings,
  today = astanaToday(),
) {
  const own = marksByOrder(marks)
  return bonusAccount(
    orders.flatMap((order) => bonusLot(order, own.get(order.id) ?? [], installment) ?? []),
    marks
      .filter((mark) => mark.state === 'active' && mark.method === 'bonus')
      .map((mark) => ({ amount: mark.amount, day: dateToDay(mark.createdAt) })),
    today,
  )
}

/** Все почты покупателя: с регистрацией в кабинете их может быть несколько. */
async function buyerEmails(payload: Payload, order: Order) {
  const email = normalizeEmail(order.buyer.email)
  return email ? studentEmails(await findStudent(payload, email), email).sort() : []
}

/** Сколько бонусов у покупателя заказа. У организаций бонусов нет: скидка уже в цене. */
export async function buyerBonus(payload: Payload, order: Order, req?: PayloadRequest) {
  const emails = order.buyer.type === 'company' ? [] : await buyerEmails(payload, order)
  if (!emails.length) return 0
  const { docs: orders } = await payload.find({
    collection: 'orders',
    where: { and: [{ 'buyer.email': { in: emails } }, { mode: { equals: order.mode } }] },
    pagination: false,
    req,
    ...options,
  })
  const [{ docs: marks }, { installment }] = await Promise.all([
    payload.find({
      collection: 'order-payments',
      where: { order: { in: orders.map((item) => item.id) } },
      pagination: false,
      req,
      ...options,
    }),
    loadPaymentSettings(payload),
  ])
  return accountOf(orders, marks, installment).balance
}

/**
 * Почему заказ нельзя оплатить бонусами на эту сумму; null — можно. Замок — на человеке: два его
 * заказа, отмеченные одновременно, не потратят одни и те же бонусы.
 */
export async function bonusBlocked(
  payload: Payload,
  order: Order,
  amount: number,
  req: PayloadRequest,
) {
  if (order.buyer.type === 'company') return 'У организаций бонусов нет: скидка уже в цене.'
  const [email] = await buyerEmails(payload, order)
  if (!email) return 'В заказе нет почты клиента — бонусы посчитать нельзя.'
  const db = await sqlIn(payload, req)
  await db.execute(sql`select pg_advisory_xact_lock(hashtext(${`bonus:${email}`}))`)
  const balance = await buyerBonus(payload, order, req)
  if (amount <= balance) return null
  return balance > 0
    ? `У клиента только ${formatKzt(balance)} бонусами. Выберите «Другая сумма».`
    : 'У клиента нет действующих бонусов.'
}
