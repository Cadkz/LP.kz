// @ts-check
// Деньги по заказу (15.12.2026): сколько всего, сколько пришло, сколько осталось и в каком заказ
// состоянии. Картой — подтверждает банк (Halyk ePay), Kaspi, рассрочку и счёт организации
// отмечает менеджер кнопкой «Оплата получена». Чистые функции: правила в одном месте, тесты рядом.

import { coursePrice, installmentRule } from './cart.mjs'

/** @typedef {'kaspi' | 'kaspi-credit' | 'invoice' | 'bonus'} MarkMethod */
/** @typedef {MarkMethod | 'card'} MoneyMethod   чем пришли или вернулись деньги; карту ведёт банк */
/** @typedef {'booking' | 'full' | 'other'} MarkWhat */
/** @typedef {'leave' | 'keep' | 'again'} RefundPlace */
/** @typedef {'mistake' | 'refund'} CancelKind */
/** @typedef {'none' | 'waiting' | 'card' | 'check' | 'partial' | 'paid' | 'refunded' | 'closed'} MoneyState */

/** Чем заплатили на самом деле — менеджер выбирает из этого списка. */
export const MARK_METHODS = /** @type {Record<MarkMethod, string>} */ ({
  kaspi: 'Kaspi',
  'kaspi-credit': 'Рассрочка Kaspi',
  invoice: 'Счёт организации',
  bonus: 'Бонусы',
})

/** @type {Record<MoneyMethod, string>} */
export const METHOD_LABELS = { ...MARK_METHODS, card: 'Карта' }

/** Что с местом после возврата (аудит 28.12.2026, № 43): от этого зависят остаток, группа и доступ. */
export const REFUND_PLACES = /** @type {Record<RefundPlace, string>} */ ({
  leave: 'Отказался: место освобождается, уроки закрываются',
  keep: 'Учится дальше: вернули лишнее или сделали скидку',
  again: 'Заплатит заново другим способом',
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
 * Деньги есть, место за клиентом: напоминания о старте, места в группе. «Деньги вернули» при части
 * суммы: клиент отказался, центр удержал расходы — места за ним уже нет.
 * @param {{ received?: number | null, moneyState?: string | null }} order
 */
export const placeHeld = (order) =>
  (order.received ?? 0) > 0 && order.moneyState !== 'closed' && order.moneyState !== 'refunded'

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
 * Возврат денег клиенту. `waived` — на сколько меньше клиент теперь должен: отказался от курса — его
 * неоплаченную часть больше не ждём.
 * @typedef {{ amount: number, method: MoneyMethod, place: RefundPlace | null, waived: number }} Refund
 */

const sum = (/** @type {Refund[]} */ rows, /** @type {(row: Refund) => boolean} */ fits) =>
  rows.filter(fits).reduce((total, row) => total + row.amount, 0)

/**
 * Итог по деньгам. `marked` — сумма действующих отметок менеджера; `refunded` — последняя
 * отменённая отметка была возвратом денег; `closed` — заказ закрыт («не состоялся»); `refunds` —
 * возвраты, целиком или частью; `left` — клиент отказался от всех курсов заказа.
 * Возврат не делает из клиента должника: остаток снова ждём, только если он заплатит заново (`again`).
 * Возврат на карту банк уже вычел из `paidAmount`.
 * Пришло больше стоимости (клиент заплатил и картой, и в Kaspi) — «проверить», а не «оплачен».
 * @param {OrderMoney} order
 * @param {{ marked: number, refunded: boolean, closed: boolean, refunds?: Refund[], left?: boolean }} extra
 * @returns {{ received: number, leftToPay: number, moneyState: MoneyState }}
 */
export function orderMoney(order, extra) {
  const refunds = extra.refunds ?? []
  const came = cardReceived(order) + extra.marked
  const received = came - sum(refunds, (row) => row.method !== 'card')
  const paid =
    came +
    sum(refunds, (row) => row.method === 'card') -
    sum(refunds, (row) => row.place === 'again')
  const waived = refunds.reduce((total, row) => total + row.waived, 0)
  const leftToPay = extra.left ? 0 : Math.max(0, order.total - waived - paid)
  const refunded = extra.refunded || refunds.length > 0 || order.paymentState === 'refunded'
  /** @returns {MoneyState} */
  const state = () => {
    if (extra.closed) return 'closed'
    if (order.total <= 0) return 'none'
    if (order.paymentState === 'mismatch') return 'check'
    if (extra.left) return 'refunded'
    if (received > order.total) return 'check'
    if (received > 0) return leftToPay > 0 ? 'partial' : 'paid'
    if (refunded) return 'refunded'
    return order.payment === 'card' && order.paymentState ? 'card' : 'waiting'
  }
  return { received, leftToPay, moneyState: state() }
}

/**
 * Сколько ещё можно вернуть каждым способом: пришло минус уже возвращённое. Карты здесь нет — на карту
 * возвращает банк.
 * @param {{ amount: number, method: MoneyMethod }[]} marks действующие отметки об оплате
 * @param {{ amount: number, method: MoneyMethod }[]} refunds действующие возвраты
 * @returns {{ method: MarkMethod, amount: number }[]}
 */
export function refundable(marks, refunds) {
  const methods = /** @type {MarkMethod[]} */ (Object.keys(MARK_METHODS))
  const total = (
    /** @type {{ amount: number, method: MoneyMethod }[]} */ rows,
    /** @type {MarkMethod} */ method,
  ) => rows.filter((row) => row.method === method).reduce((all, row) => all + row.amount, 0)
  return methods
    .map((method) => ({ method, amount: total(marks, method) - total(refunds, method) }))
    .filter((row) => row.amount > 0)
}

/**
 * Можно ли записать возврат. Ошибка — текстом, null — можно. `received` — сколько по заказу есть сейчас.
 * @param {{ amount: unknown, place: unknown }} input
 * @param {{ available: number, received: number }} money
 * @returns {string | null}
 */
export function refundError(input, money) {
  const amount = Number(input.amount)
  if (!Number.isSafeInteger(amount) || amount <= 0) return 'Впишите сумму в тенге, без копеек.'
  if (amount > money.available)
    return `Этим способом пришло ${kzt(money.available)}. Больше вернуть нельзя.`
  if (!isRefundPlace(input.place)) return 'Выберите, что с местом на курсе.'
  if (input.place === 'keep' && amount >= money.received)
    return 'Вернули все деньги — значит, клиент отказался или заплатит заново. Выберите одно из двух.'
  return null
}

/** @param {unknown} value @returns {value is RefundPlace} */
export const isRefundPlace = (value) => typeof value === 'string' && value in REFUND_PLACES

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const kzt = (/** @type {number} */ value) => `${money.format(value)} ₸`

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

/** Курс, за который платят (не резерв и не заявка без даты). @param {{ path?: string | null }} item */
export const isPaidItem = (item) => item.path === 'pay' || item.path === 'confirm'

/**
 * Бонусы клиенту после полной оплаты. Рассрочка Kaspi — бонусов нет, организации — скидка уже
 * в цене. Оформлял рассрочку, а заплатил сразу — бонус считаем по наценке из настроек. Часть заказа
 * оплатили бонусами — новые бонусы только за ту долю, что пришла деньгами. Вернули часть денег, а
 * человек учится дальше, — бонусы тоже за остальное; от курса отказались — за него бонусов нет.
 * @param {{ bonus?: number | null, payment: string, company: boolean, total: number,
 *   paidByBonus: number, givenBack?: number,
 *   items: { refusedAt?: string | null, price?: number | null, seats: number, path: string, bonus?: number | null,
 *     installmentMonths?: number | null, courseTitle: string }[] }} order
 *   `givenBack` — вернули деньгами тем, кто учится дальше
 * @param {MarkMethod[]} methods  чем платили (действующие отметки)
 * @param {import('./cart.mjs').InstallmentSettings} settings
 * @returns {{ amount: number, reason: 'ok' | 'credit' | 'company' | 'none' }}
 */
export function bonusDue(order, methods, settings) {
  if (order.company) return { amount: 0, reason: 'company' }
  if (methods.includes('kaspi-credit')) return { amount: 0, reason: 'credit' }
  const items = order.items.filter((item) => isPaidItem(item) && !item.refusedAt)
  const refused = order.items.filter((item) => isPaidItem(item) && item.refusedAt)
  const total = order.total - refused.reduce((all, item) => all + (item.price ?? 0) * item.seats, 0)
  let amount = refused.length
    ? items.reduce((all, item) => all + (item.bonus ?? 0), 0)
    : (order.bonus ?? 0)
  if (order.payment === 'kaspi-credit')
    amount = items.reduce((all, item) => {
      if (!item.installmentMonths || !item.price) return all + (item.bonus ?? 0)
      return all + bonusInPrice(item.price, item.courseTitle, settings) * item.seats
    }, 0)
  const notMoney = order.paidByBonus + (order.givenBack ?? 0)
  if (notMoney > 0 && total > 0)
    amount = Math.floor((amount * Math.max(0, total - notMoney)) / total)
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
