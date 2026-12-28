import type { Payload } from 'payload'
import { spentBonus } from '@/domain/bonusAccount.mjs'
import type { InstallmentSettings } from '@/domain/cart.mjs'
import { bonusDue, METHOD_LABELS } from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { passToCrm } from '../crm/pass'
import { sendPaidMail } from '../paidMail'
import { loadPaymentSettings } from '../paymentSettings'
import { syncPlaces } from '../sales/places'
import { notifyCancelled, notifyManualPaid } from '../telegram/notify'
import { activeRefunds, isRefund, paidMethods } from './recalc'

/** Бонусы по заказу при известных настройках рассрочки (кабинет считает сразу много заказов). */
export const bonusOf = (order: Order, marks: OrderPayment[], installment: InstallmentSettings) =>
  bonusDue(
    {
      bonus: order.bonus,
      payment: order.payment,
      company: order.buyer.type === 'company',
      total: order.total,
      paidByBonus: spentBonus(marks).reduce((sum, spend) => sum + spend.amount, 0),
      givenBack: activeRefunds(marks)
        .filter((mark) => mark.method !== 'bonus' && mark.place !== 'leave')
        .reduce((sum, mark) => sum + mark.amount, 0),
      items: order.items ?? [],
    },
    paidMethods(marks),
    installment,
  )

/** Бонусы клиенту по фактическим оплатам: считаем и показываем, но не начисляем. */
export async function orderBonus(payload: Payload, order: Order, marks: OrderPayment[]) {
  const { installment } = await loadPaymentSettings(payload)
  return bonusOf(order, marks, installment)
}

/**
 * После отметки — то же, что после оплаты картой: Telegram, сделка в Битрикс24, свободные места,
 * письмо клиенту. Отметка уже сохранена: сбой любого шага её не отменяет. Итог письма — в отметку,
 * чтобы менеджер видел, узнал ли клиент.
 */
export async function afterMark(
  payload: Payload,
  order: Order,
  mark: OrderPayment,
  extra: { first: boolean; bonus: number; crmKey: string },
) {
  await notifyManualPaid(payload, order, mark.id, {
    amount: mark.amount,
    method: METHOD_LABELS[mark.method],
    by: mark.markedByName,
    first: extra.first,
    left: order.leftToPay ?? 0,
    bonus: extra.bonus,
  })
  const [mail] = await Promise.all([
    sendPaidMail(payload, order, {
      amount: mark.amount,
      credit: mark.method === 'kaspi-credit',
      bonus: mark.method === 'bonus',
    }),
    passToCrm(payload, extra.crmKey),
    syncPlaces(payload, order.id),
  ])
  await payload.update({
    collection: 'order-payments',
    id: mark.id,
    data: { mail },
    overrideAccess: true,
    depth: 0,
  })
  return mail
}

/**
 * После отмены отметки, возврата денег или отмены записи о возврате: Telegram, запись в сделке, места.
 * Письмо клиенту само не уходит: менеджер отправляет его кнопкой в заказе.
 */
export async function afterCancel(
  payload: Payload,
  order: Order,
  mark: OrderPayment,
  crmKey: string,
) {
  const cancelled = mark.state === 'cancelled'
  await notifyCancelled(payload, order, `${mark.id}${cancelled ? '' : ':refund'}`, {
    amount: mark.amount,
    by: (cancelled ? mark.cancelledByName : mark.markedByName) ?? '',
    reason: (cancelled ? mark.cancelReason : mark.reason) ?? '',
    what: !cancelled ? 'refund' : isRefund(mark) ? 'refund-undone' : 'cancel',
    left: order.leftToPay ?? 0,
  })
  await Promise.all([passToCrm(payload, crmKey), syncPlaces(payload, order.id)])
}
