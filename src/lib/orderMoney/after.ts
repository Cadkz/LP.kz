import type { Payload } from 'payload'
import type { InstallmentSettings } from '@/domain/cart.mjs'
import { bonusDue, MARK_METHODS } from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { passToCrm } from '../crm/pass'
import { sendPaidMail } from '../paidMail'
import { loadPaymentSettings } from '../paymentSettings'
import { syncPlaces } from '../sales/places'
import { notifyCancelled, notifyManualPaid } from '../telegram/notify'
import { paidMethods } from './recalc'

/** Бонусы по заказу при известных настройках рассрочки (кабинет считает сразу много заказов). */
export const bonusOf = (order: Order, marks: OrderPayment[], installment: InstallmentSettings) =>
  bonusDue(
    {
      bonus: order.bonus,
      payment: order.payment,
      company: order.buyer.type === 'company',
      total: order.total,
      paidByBonus: marks
        .filter((mark) => mark.state === 'active' && mark.method === 'bonus')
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
    method: MARK_METHODS[mark.method],
    by: mark.markedByName,
    first: extra.first,
    left: order.leftToPay ?? 0,
    bonus: extra.bonus,
  })
  const [mail] = await Promise.all([
    sendPaidMail(payload, order, {
      amount: mark.amount,
      first: extra.first,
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

/** После отмены отметки: Telegram, запись в сделке, места обратно. Клиенту письмо не шлём. */
export async function afterCancel(
  payload: Payload,
  order: Order,
  mark: OrderPayment,
  crmKey: string,
) {
  await notifyCancelled(payload, order, mark.id, {
    amount: mark.amount,
    by: mark.cancelledByName ?? '',
    reason: mark.cancelReason ?? '',
    refund: mark.cancelKind === 'refund',
    left: order.leftToPay ?? 0,
  })
  await Promise.all([passToCrm(payload, crmKey), syncPlaces(payload, order.id)])
}
