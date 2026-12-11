// Оплата картой (Halyk ePay, этап 5) → отметка в сделке заказа Битрикс24: запись в ленте, дело
// менеджеру и стадия «оплачено» (если задан её код). Только собирает запросы, сеть —
// в bitrix24Client.mjs. По метке с номером платежа повтор понимает, что запись уже есть.

import { OWNER_TYPE, todoDeadline } from './bitrix24.mjs'

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number} value */
const kzt = (value) => `${money.format(value)} ₸`

/** @typedef {import('./integrations').CrmPayment} CrmPayment */

/** Метка записи об оплате в ленте сделки; рядом — номер платежа, чтобы не записать дважды. */
export const PAID_MARK = 'Оплата картой на сайте'

/** @param {CrmPayment} payment */
export const paymentMark = (payment) => `${PAID_MARK}, платёж ${payment.invoiceId}`

/**
 * Запись в ленте сделки (BB-коды Битрикс24).
 * @param {CrmPayment} payment
 */
export function paymentComment(payment) {
  const test = payment.test ? ' (ТЕСТ: тестовый контур банка, денег нет)' : ''
  const head =
    payment.state === 'paid'
      ? `[b]${paymentMark(payment)}: получено ${kzt(payment.amount)}[/b]${test}`
      : `[b]${paymentMark(payment)}: сумма не совпала — проверьте[/b]${test}`
  const card = [
    payment.cardMask ? `карта ${payment.cardMask}` : '',
    payment.reference ? `RRN ${payment.reference}` : '',
  ]
    .filter(Boolean)
    .join(', ')
  return [
    head,
    `Заказ ${payment.orderNumber}, Halyk ePay${card ? `, ${card}` : ''}.`,
    payment.state === 'paid'
      ? 'Подтверждено банком напрямую сайту (не по возврату клиента на сайт). Закрепите места; бонусы — после полной оплаты.'
      : `${payment.note ?? 'Банк сообщил об оплате, но сумма или терминал не совпали с заказом.'} Сверьте в кабинете epay.homebank.kz.`,
  ].join('\n')
}

/**
 * Дело менеджеру в сделке.
 * @param {CrmPayment} payment
 * @param {{ dealId: string, now: Date, responsibleId?: string }} input
 */
export function toBitrix24PaymentTodo(payment, input) {
  const title =
    payment.state === 'paid'
      ? `${PAID_MARK}: ${kzt(payment.amount)} — подтвердить места`
      : `${PAID_MARK}: сумма не совпала — проверить`
  return {
    method: 'crm.activity.todo.add',
    params: {
      ownerTypeId: OWNER_TYPE.deal,
      ownerId: Number(input.dealId),
      deadline: todoDeadline(input.now),
      title: `${title} (${payment.invoiceId})`,
      description: paymentComment(payment).replaceAll('[b]', '').replaceAll('[/b]', ''),
      ...(input.responsibleId ? { responsibleId: Number(input.responsibleId) } : {}),
    },
  }
}

/**
 * Перевод сделки в стадию «оплачено» — только при оплате и если код стадии задан
 * (BITRIX24_DEAL_PAID_STAGE, например PREPAYMENT_INVOICE или C3:EXECUTING).
 * @param {CrmPayment} payment
 * @param {string} dealId
 * @param {string | undefined} stageId
 */
export function toBitrix24PaidStage(payment, dealId, stageId) {
  if (payment.state !== 'paid' || !stageId) return null
  return {
    method: 'crm.deal.update',
    params: { id: Number(dealId), fields: { STAGE_ID: stageId } },
  }
}
