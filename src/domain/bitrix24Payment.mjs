// Оплата заказа → отметка в сделке Битрикс24: запись в ленте, дело менеджеру
// (стадия сделки — bitrix24Stage.mjs). Картой — подтвердил банк (Halyk ePay, этап 5); Kaspi, рассрочка и счёт —
// отметил менеджер на сайте (15.12.2026). Только собирает запросы, сеть — в bitrix24Client.mjs.
// По метке с номером платежа или отметки повтор понимает, что запись уже есть.

import { OWNER_TYPE, todoDeadline } from './bitrix24.mjs'

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number} value */
const kzt = (value) => `${money.format(value)} ₸`

/** @typedef {import('./integrations').CrmPayment} CrmPayment */

/** Метка записи об оплате в ленте сделки; рядом — номер платежа, чтобы не записать дважды. */
export const PAID_MARK = 'Оплата картой на сайте'

/** Отменили отметку менеджера (ошибка или возврат денег). @param {CrmPayment} payment */
const undone = (payment) => payment.state === 'cancelled' || payment.state === 'refunded'

/** Остаток после брони картой: места уже подтверждены. @param {CrmPayment} payment */
const cardRest = (payment) => payment.state === 'paid' && payment.first === false

/**
 * Что дальше после оплаты картой: сколько осталось и нужно ли закреплять места. У записей до
 * 23.12.2026 остатка нет — не пишем его.
 * @param {CrmPayment} payment
 */
function cardNext(payment) {
  const places = cardRest(payment) ? '' : ' Закрепите места.'
  if (payment.left === undefined) return places.trim() || 'Доплата после брони.'
  if (payment.left > 0) return `Осталось оплатить: ${kzt(payment.left)}.${places}`
  return `Заказ оплачен полностью.${places}`
}

/** @param {CrmPayment} payment */
export function paymentMark(payment) {
  if (payment.state === 'kaspi') return 'Клиент просит счёт в Kaspi.kz вместо карты'
  if (payment.state === 'transfer') return `Перевели в другую группу (${payment.invoiceId})`
  if (!payment.manual) return `${PAID_MARK}, платёж ${payment.invoiceId}`
  if (payment.state === 'refunded') return `Деньги вернули клиенту (${payment.invoiceId})`
  if (payment.manual.undone) return `Запись о возврате отменена (${payment.invoiceId})`
  if (payment.state === 'cancelled') return `Отметка об оплате отменена (${payment.invoiceId})`
  return `Оплата отмечена менеджером (${payment.invoiceId})`
}

/**
 * Запись об отметке менеджера: кто, чем заплатили, сколько осталось, бонусы.
 * @param {CrmPayment} payment
 * @param {import('./integrations').CrmManualMark} manual
 */
function manualComment(payment, manual) {
  const test = payment.test ? ' (ТЕСТ: заказ с тестовой копии сайта)' : ''
  const rest = manual.left
    ? `Осталось оплатить: ${kzt(manual.left)} из ${kzt(manual.total)}.`
    : payment.state === 'refunded'
      ? 'Доплачивать клиенту ничего не нужно.'
      : 'Заказ оплачен полностью.'
  if (undone(payment))
    return [
      `[b]${paymentMark(payment)}: ${manual.undone ? '' : '−'}${kzt(payment.amount)}[/b]${test}`,
      `Заказ ${payment.orderNumber}, ${manual.method}. ${payment.state === 'refunded' ? 'Записал' : 'Отменил'}: ${manual.by}. Причина: ${payment.note ?? 'не указана'}.`,
      `${rest} Проверьте стадию сделки — сайт её назад не двигает.`,
    ].join('\n')
  return [
    `[b]${paymentMark(payment)}: получено ${kzt(payment.amount)}[/b]${test}`,
    `Заказ ${payment.orderNumber}, ${manual.method}. Отметил: ${manual.by}.`,
    rest,
    ...(manual.bonus ? [`Положено бонусов клиенту: ${kzt(manual.bonus)}.`] : []),
  ].join('\n')
}

/**
 * Запись в ленте сделки (BB-коды Битрикс24).
 * @param {CrmPayment} payment
 */
export function paymentComment(payment) {
  if (payment.manual) return manualComment(payment, payment.manual)
  if (payment.state === 'transfer')
    return [
      `[b]${paymentMark(payment)}[/b]${payment.test ? ' (ТЕСТ: заказ с тестовой копии сайта)' : ''}`,
      payment.note ?? '',
      `Заказ ${payment.orderNumber}. Оплата не изменилась.`,
    ].join('\n')
  if (payment.state === 'kaspi')
    return [
      `[b]${paymentMark(payment)}: ${kzt(payment.amount)}[/b]${payment.test ? ' (ТЕСТ: заказ с тестовой копии сайта)' : ''}`,
      'Оплата картой не прошла. Выставьте счёт в Kaspi.kz на номер клиента — на этот же заказ, второго заказа нет.',
      `Заказ ${payment.orderNumber}. Деньги придут — отметьте оплату в заказе на сайте.`,
    ].join('\n')
  const test = payment.test ? ' (ТЕСТ, денег нет)' : ''
  const card = [
    payment.cardMask ? `карта ${payment.cardMask}` : '',
    payment.reference ? `RRN ${payment.reference}` : '',
  ]
    .filter(Boolean)
    .join(', ')
  // Сначала что случилось и что делать, номера для сверки — в конце. Метка с номером платежа
  // обязательна: по ней повтор видит, что запись уже есть.
  const details = `Заказ ${payment.orderNumber}. ${paymentMark(payment)}${card ? `, ${card}` : ''}.`
  if (payment.state === 'paid')
    return [
      `[b]Клиент оплатил картой ${kzt(payment.amount)}[/b]${test}`,
      cardNext(payment),
      ...(payment.note ? [payment.note] : []),
      details,
    ].join('\n')
  return [
    `[b]${paymentMark(payment)}: сумма не совпала — проверьте[/b]${test}`,
    `Заказ ${payment.orderNumber}, Halyk ePay${card ? `, ${card}` : ''}.`,
    `${payment.note ?? 'Банк сообщил об оплате, но сумма или терминал не совпали с заказом.'} Сверьте в кабинете epay.homebank.kz.`,
  ].join('\n')
}

/** @param {CrmPayment} payment */
function todoTitle(payment) {
  if (payment.state === 'kaspi') return `Выставить счёт в Kaspi.kz: ${kzt(payment.amount)}`
  if (payment.manual)
    return undone(payment)
      ? `${payment.state === 'refunded' ? 'Деньги вернули клиенту' : payment.manual.undone ? 'Запись о возврате отменена' : 'Отметка об оплате отменена'}: ${kzt(payment.amount)} — проверить сделку`
      : `Оплата получена: ${kzt(payment.amount)} — подтвердить места`
  return payment.state === 'paid'
    ? `${PAID_MARK}: ${kzt(payment.amount)} — подтвердить места`
    : `${PAID_MARK}: сумма не совпала — проверить`
}

/**
 * Нужно ли дело менеджеру: доплата после брони — только запись в ленте, места уже подтверждены.
 * @param {CrmPayment} payment
 */
export const needsTodo = (payment) =>
  payment.manual
    ? undone(payment) || payment.manual.first === true
    : payment.state !== 'transfer' && !cardRest(payment)

/**
 * Дело менеджеру в сделке.
 * @param {CrmPayment} payment
 * @param {{ dealId: string, now: Date, responsibleId?: string }} input
 */
export function toBitrix24PaymentTodo(payment, input) {
  return {
    method: 'crm.activity.todo.add',
    params: {
      ownerTypeId: OWNER_TYPE.deal,
      ownerId: Number(input.dealId),
      deadline: todoDeadline(input.now),
      title: `${todoTitle(payment)} (${payment.invoiceId})`,
      description: paymentComment(payment).replaceAll('[b]', '').replaceAll('[/b]', ''),
      ...(input.responsibleId ? { responsibleId: Number(input.responsibleId) } : {}),
    },
  }
}
