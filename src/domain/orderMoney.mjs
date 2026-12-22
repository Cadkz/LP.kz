// @ts-check
// Деньги по заказу (15.12.2026): сколько всего, сколько пришло, сколько осталось и в каком заказ
// состоянии. Картой — подтверждает банк (Halyk ePay), Kaspi, рассрочку и счёт организации
// отмечает менеджер кнопкой «Оплата получена». Чистые функции: правила в одном месте, тесты рядом.

import { coursePrice, installmentRule } from './cart.mjs'

/** @typedef {'kaspi' | 'kaspi-credit' | 'invoice' | 'bonus'} MarkMethod */
/** @typedef {'booking' | 'full' | 'other'} MarkWhat */
/** @typedef {'mistake' | 'refund'} CancelKind */
/** @typedef {'none' | 'waiting' | 'card' | 'check' | 'partial' | 'paid' | 'refunded' | 'closed'} MoneyState */

/** Чем заплатили на самом деле — менеджер выбирает из этого списка. */
export const MARK_METHODS = /** @type {Record<MarkMethod, string>} */ ({
  kaspi: 'Kaspi',
  'kaspi-credit': 'Рассрочка Kaspi',
  invoice: 'Счёт организации',
  bonus: 'Бонусы',
})

/** Состояние денег по заказу — в списке заказов и в блоке «Оплата». */
export const MONEY_LABELS = /** @type {Record<MoneyState, string>} */ ({
  waiting: 'Ждёт оплаты',
  card: 'Ждёт оплаты картой',
  check: 'Платёж нужно проверить',
  partial: 'Ждёт доплаты',
  paid: 'Оплачен полностью',
  refunded: 'Деньги вернули',
  closed: 'Не состоялся',
  none: 'Без оплаты',
})

export const CANCEL_LABELS = /** @type {Record<CancelKind, string>} */ ({
  mistake: 'Отметили по ошибке',
  refund: 'Вернули деньги клиенту',
})

export const REASON_MIN = 3
export const REASON_MAX = 300

/**
 * Деньги есть, место за клиентом: напоминания о старте, места в группе.
 * @param {{ received?: number | null, moneyState?: string | null }} order
 */
export const placeHeld = (order) => (order.received ?? 0) > 0 && order.moneyState !== 'closed'

/**
 * @typedef {object} OrderMoney
 * @property {number} total
 * @property {string} payment             способ, выбранный при оформлении
 * @property {string | null | undefined} [paymentState]  состояние оплаты картой — ставит только банк
 * @property {number | null | undefined} [paidAmount]    пришло картой
 * @property {number | null | undefined} [payNow]
 */

/** Пришло картой — только подтверждённое банком. @param {OrderMoney} order */
export const cardReceived = (order) =>
  order.paymentState === 'paid' ? (order.paidAmount ?? order.payNow ?? 0) : 0

/**
 * Сколько можно заплатить картой на сайте сейчас; 0 — нельзя. Первый платёж — то, что посчитали при
 * оформлении, и только если выбрали карту. После брони — весь остаток, чем бы ни внесли бронь
 * (владелец, 22.12.2026). Организации платят по счёту; курсы, где менеджер ещё не подтвердил место,
 * заранее не оплачивают.
 * @param {{ payment: string, payNow?: number | null, afterConfirm?: number | null,
 *   leftToPay?: number | null, moneyState?: string | null, company: boolean }} order
 */
export function cardDue(order) {
  const state = order.moneyState ?? 'waiting'
  if (state === 'partial')
    return order.company || (order.afterConfirm ?? 0) > 0 ? 0 : Math.max(0, order.leftToPay ?? 0)
  if (state !== 'waiting' && state !== 'card') return 0
  return order.payment === 'card' ? Math.max(0, order.payNow ?? 0) : 0
}

/**
 * Итог по деньгам. `marked` — сумма действующих отметок менеджера; `refunded` — последняя
 * отменённая отметка была возвратом денег; `closed` — заказ закрыт («не состоялся»).
 * Пришло больше стоимости (клиент заплатил и картой, и в Kaspi) — «проверить», а не «оплачен».
 * @param {OrderMoney} order
 * @param {{ marked: number, refunded: boolean, closed: boolean }} extra
 * @returns {{ received: number, leftToPay: number, moneyState: MoneyState }}
 */
export function orderMoney(order, extra) {
  const received = cardReceived(order) + extra.marked
  const leftToPay = Math.max(0, order.total - received)
  const refunded = extra.refunded || order.paymentState === 'refunded'
  /** @returns {MoneyState} */
  const state = () => {
    if (extra.closed) return 'closed'
    if (order.total <= 0) return 'none'
    if (order.paymentState === 'mismatch' || received > order.total) return 'check'
    if (received > 0) return leftToPay > 0 ? 'partial' : 'paid'
    if (refunded) return 'refunded'
    return order.payment === 'card' && order.paymentState ? 'card' : 'waiting'
  }
  return { received, leftToPay, moneyState: state() }
}

/**
 * Сумма брони, которую ждём первой: у заказа с бронью — всё, кроме остатка; иначе брони нет.
 * @param {{ total: number, rest?: number | null }} order
 */
export function bookingSum(order) {
  const rest = order.rest ?? 0
  return rest > 0 && rest < order.total ? order.total - rest : 0
}

/**
 * Сумма отметки: бронь и «всё» считает сервер, свою сумму вписывает менеджер. Ошибка — текстом.
 * @param {{ what: unknown, amount?: unknown }} input
 * @param {{ total: number, rest?: number | null }} order
 * @param {{ received: number, leftToPay: number }} money
 * @returns {{ ok: true, what: MarkWhat, amount: number } | { ok: false, error: string }}
 */
export function markAmount(input, order, money) {
  if (money.leftToPay <= 0) return { ok: false, error: 'Заказ уже оплачен полностью.' }
  if (input.what === 'full') return { ok: true, what: 'full', amount: money.leftToPay }
  if (input.what === 'booking') {
    const amount = bookingSum(order)
    if (!amount || money.received > 0)
      return { ok: false, error: 'Бронь по этому заказу уже отмечена или её не было.' }
    return { ok: true, what: 'booking', amount }
  }
  if (input.what !== 'other') return { ok: false, error: 'Выберите, что пришло.' }
  const amount = Number(input.amount)
  if (!Number.isSafeInteger(amount) || amount <= 0)
    return { ok: false, error: 'Впишите сумму в тенге, без копеек.' }
  if (amount > money.leftToPay)
    return { ok: false, error: 'Сумма больше, чем осталось оплатить. Проверьте, нет ли опечатки.' }
  return { ok: true, what: 'other', amount }
}

/** @param {unknown} value @returns {value is MarkMethod} */
export const isMarkMethod = (value) => typeof value === 'string' && value in MARK_METHODS

/** @param {unknown} value @returns {value is CancelKind} */
export const isCancelKind = (value) => value === 'mistake' || value === 'refund'

/** Причина отмены или закрытия: обязательна, в одну строку. @param {unknown} value */
export function readReason(value) {
  const text = typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
  return text.length >= REASON_MIN ? text.slice(0, REASON_MAX) : null
}

/**
 * Почему оплату отметить нельзя; null — можно.
 * @param {MoneyState} state
 * @returns {string | null}
 */
export function markBlocked(state) {
  if (state === 'none') return 'В заказе нечего оплачивать: это резерв или заявка без даты.'
  if (state === 'paid') return 'Заказ уже оплачен полностью.'
  if (state === 'closed') return 'Заказ закрыт. Сначала верните его в работу.'
  if (state === 'check')
    return 'Сначала разберитесь с платежом: банк прислал другую сумму или клиент заплатил дважды.'
  return null
}

/**
 * Бонусы клиенту после полной оплаты. Рассрочка Kaspi — бонусов нет, организации — скидка уже
 * в цене. Оформлял рассрочку, а заплатил сразу — бонус считаем по наценке из настроек. Часть заказа
 * оплатили бонусами — новые бонусы только за ту долю, что пришла деньгами.
 * @param {{ bonus?: number | null, payment: string, company: boolean, total: number,
 *   paidByBonus: number,
 *   items: { price?: number | null, seats: number, path: string, bonus?: number | null,
 *     installmentMonths?: number | null, courseTitle: string }[] }} order
 * @param {MarkMethod[]} methods  чем платили (действующие отметки)
 * @param {import('./cart.mjs').InstallmentSettings} settings
 * @returns {{ amount: number, reason: 'ok' | 'credit' | 'company' | 'none' }}
 */
export function bonusDue(order, methods, settings) {
  if (order.company) return { amount: 0, reason: 'company' }
  if (methods.includes('kaspi-credit')) return { amount: 0, reason: 'credit' }
  let amount = order.bonus ?? 0
  if (order.payment === 'kaspi-credit')
    amount = order.items.reduce((sum, item) => {
      if (item.path !== 'pay' && item.path !== 'confirm') return sum
      if (!item.installmentMonths || !item.price) return sum + (item.bonus ?? 0)
      return sum + bonusInPrice(item.price, item.courseTitle, settings) * item.seats
    }, 0)
  if (order.paidByBonus > 0 && order.total > 0)
    amount = Math.floor((amount * Math.max(0, order.total - order.paidByBonus)) / order.total)
  return amount > 0 ? { amount, reason: 'ok' } : { amount: 0, reason: 'none' }
}

/**
 * Наценка рассрочки внутри цены за место (обратный счёт к coursePrice).
 * @param {number} price
 * @param {string} title
 * @param {import('./cart.mjs').InstallmentSettings} settings
 */
function bonusInPrice(price, title, settings) {
  const rule = installmentRule(price, [title], { ...settings, enabled: true, minPrice: 0 })
  if (!rule?.markup) return 0
  const base = Math.floor((price * 1000) / (1000 + Math.round(rule.markup * 10)))
  return coursePrice(base, rule).bonus
}
