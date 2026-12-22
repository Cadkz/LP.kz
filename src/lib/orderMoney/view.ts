import type { Payload } from 'payload'
import {
  bookingSum,
  CANCEL_LABELS,
  MARK_METHODS,
  type MarkMethod,
  MONEY_LABELS,
  type MoneyState,
  markBlocked,
} from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { formatDateTime } from '../format'
import { orderBonus } from './after'
import { buyerBonus } from './bonus'
import { loadMarks, moneyOf } from './recalc'

/** Строка истории: отметка менеджера или оплата картой (её не отменить). */
export type HistoryLine = {
  id: string
  /** Номер отметки, если её можно отменить. */
  markId: number | null
  amount: number
  method: string
  who: string
  at: string
  mail: string | null
  cancelled: { kind: string; reason: string; who: string; at: string } | null
}

/** Что показывает блок «Оплата» в карточке заказа. */
export type OrderMoneyView = {
  number: string
  state: MoneyState
  stateLabel: string
  total: number
  received: number
  left: number
  /** Сумма брони, если её можно отметить; 0 — брони нет или деньги уже были. */
  booking: number
  /** Способ, который выбрал клиент, — подставляем в форму. */
  method: MarkMethod | null
  /** Почему сейчас нельзя отметить оплату; null — можно. */
  blocked: string | null
  canClose: boolean
  closed: { reason: string; who: string; at: string } | null
  bonus: string | null
  /** Сколько бонусов клиент может потратить на этот заказ. */
  bonusBalance: number
  history: HistoryLine[]
  /** У вошедшего есть право отмечать оплату. */
  allowed: boolean
  admin: boolean
}

const MAIL_LABELS: Record<string, string> = {
  sent: 'Письмо клиенту отправлено',
  failed: 'Письмо не ушло — сообщите клиенту сами',
  off: 'Письма не было: нет почты',
}

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })

const BONUS_NOTES: Record<string, string | null> = {
  credit: 'Бонусов нет: оплата в рассрочку.',
  company: 'Бонусов нет: у организации скидка уже в цене.',
  none: null,
}

/** История: отметки менеджера (новые сверху), ниже — оплаты картой. */
async function loadHistory(payload: Payload, order: Order, marks: OrderPayment[]) {
  const history: HistoryLine[] = marks.map((mark) => ({
    id: `mark-${mark.id}`,
    markId: mark.state === 'active' ? mark.id : null,
    amount: mark.amount,
    method: MARK_METHODS[mark.method],
    who: mark.markedByName,
    at: formatDateTime(mark.createdAt),
    mail: mark.mail ? (MAIL_LABELS[mark.mail] ?? null) : null,
    cancelled:
      mark.state === 'cancelled'
        ? {
            kind: mark.cancelKind ? CANCEL_LABELS[mark.cancelKind] : 'Отменена',
            reason: mark.cancelReason ?? '',
            who: mark.cancelledByName ?? '',
            at: formatDateTime(mark.cancelledAt),
          }
        : null,
  }))
  const { docs: cards } = await payload.find({
    collection: 'payments',
    where: { and: [{ order: { equals: order.id } }, { state: { equals: 'paid' } }] },
    sort: '-paidAt',
    pagination: false,
    overrideAccess: true,
    depth: 0,
  })
  for (const card of cards)
    history.push({
      id: `card-${card.id}`,
      markId: null,
      amount: card.amount,
      method: card.cardMask ? `Картой ${card.cardMask}` : 'Картой',
      who: 'подтвердил банк',
      at: formatDateTime(card.paidAt),
      mail: null,
      cancelled: null,
    })
  return history
}

/** Деньги по заказу для карточки в админке; заказа нет — null. */
export async function loadOrderMoney(
  payload: Payload,
  orderId: number,
  user: { allowed: boolean; admin: boolean },
): Promise<OrderMoneyView | null> {
  const order = await payload.findByID({
    collection: 'orders',
    id: orderId,
    disableErrors: true,
    overrideAccess: true,
    depth: 0,
  })
  if (!order) return null
  const marks = await loadMarks(payload, order.id)
  const current = moneyOf(order, marks)
  const state = current.moneyState
  const bonus = state === 'paid' ? await orderBonus(payload, order, marks) : null
  const bonusBalance = current.leftToPay > 0 ? await buyerBonus(payload, order) : 0
  const history = await loadHistory(payload, order, marks)
  return {
    number: order.number,
    state,
    stateLabel: MONEY_LABELS[state],
    total: order.total,
    received: current.received,
    left: current.leftToPay,
    booking: current.received === 0 ? bookingSum(order) : 0,
    method: order.payment in MARK_METHODS ? (order.payment as MarkMethod) : null,
    blocked: markBlocked(state),
    canClose:
      state === 'waiting' || state === 'card' || state === 'partial' || state === 'refunded',
    closed: order.closedAt
      ? {
          reason: order.closeReason ?? '',
          who: order.closedBy ?? '',
          at: formatDateTime(order.closedAt),
        }
      : null,
    bonus: !bonus
      ? null
      : bonus.reason === 'ok'
        ? `Положено бонусов клиенту: ${money.format(bonus.amount)} ₸. Потратить можно на следующий заказ.`
        : (BONUS_NOTES[bonus.reason] ?? null),
    bonusBalance,
    history,
    ...user,
  }
}
