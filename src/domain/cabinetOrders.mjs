// @ts-check
// «Мои заказы» в личном кабинете (этап 8, 16.12.2026): как назвать состояние заказа покупателю и
// сколько бонусов ему положено. Суммы и состояние — готовые, из src/domain/orderMoney.mjs.

/** @typedef {import('./orderMoney.mjs').MoneyState} MoneyState */

/** Состояние заказа словами для покупателя (в админке — MONEY_LABELS). */
export const CLIENT_STATES = /** @type {Record<MoneyState, string>} */ ({
  waiting: 'Ждём оплату',
  card: 'Ждём оплату картой',
  check: 'Проверяем платёж',
  partial: 'Оплачен частично',
  paid: 'Оплачен полностью',
  refunded: 'Деньги возвращены',
  closed: 'Закрыт',
  none: 'Без оплаты',
})

/** Бонусы действуют 12 месяцев (владелец, 08.12.2026). */
export const BONUS_MONTHS = 12

/**
 * До какого дня действуют бонусы: 12 месяцев со дня, когда заказ оплатили полностью.
 * @param {string} paidDay ГГГГ-ММ-ДД
 */
export function bonusLastDay(paidDay) {
  const next = `${Number(paidDay.slice(0, 4)) + BONUS_MONTHS / 12}${paidDay.slice(4)}`
  return next.endsWith('-02-29') ? next.replace('-02-29', '-02-28') : next
}

/**
 * День полной оплаты: последние из денег — карта или действующая отметка менеджера.
 * @param {string | null | undefined} cardAt
 * @param {{ state?: string | null, what?: string | null, createdAt: string }[]} marks
 */
export function fullPaidAt(cardAt, marks) {
  const times = marks
    .filter((mark) => mark.state === 'active' && mark.what !== 'refund')
    .map((mark) => mark.createdAt)
  if (cardAt) times.push(cardAt)
  return times.sort().at(-1) ?? null
}
