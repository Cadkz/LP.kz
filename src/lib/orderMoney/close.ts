import type { Payload } from 'payload'
import { readReason } from '@/domain/orderMoney.mjs'
import { syncPlaces } from '../sales/places'
import { withOrder } from './lock'
import { fail, type MoneyReply, type Who } from './mark'
import { saveMoney } from './recalc'

const NO_ORDER = fail(404, 'Заказ не найден.')

/**
 * «Заказ не состоялся»: клиент передумал — заказ уходит из «Ждут оплаты», оплата картой по ссылке
 * закрывается, напоминания не идут, снятые места возвращаются. Деньги, если они были, остаются
 * в истории: возврат — отдельной отменой отметки.
 */
export async function closeOrder(
  payload: Payload,
  input: { orderId: number; reason: unknown },
  who: Who,
): Promise<MoneyReply> {
  const reason = readReason(input.reason)
  if (!reason) return fail(400, 'Напишите, почему заказ не состоялся.')
  const reply = await withOrder<MoneyReply>(payload, input.orderId, async (order, req) => {
    if (order.closedAt) return { ok: true, message: 'Заказ уже закрыт.' }
    if (order.moneyState === 'paid')
      return fail(409, 'Заказ оплачен полностью — закрыть его нельзя.')
    if (order.moneyState === 'check')
      return fail(409, 'Сначала разберитесь с платежом, который нужно проверить.')
    const patch = { closedAt: new Date().toISOString(), closedBy: who.name, closeReason: reason }
    await saveMoney(payload, order, patch, req)
    return { ok: true, message: 'Заказ закрыт и убран из списка «Ждут оплаты».' }
  })
  if (!reply) return NO_ORDER
  if (reply.ok) await syncPlaces(payload, input.orderId)
  return reply
}

/** Вернуть закрытый заказ в работу: деньги и места считаются заново. */
export async function reopenOrder(
  payload: Payload,
  input: { orderId: number },
): Promise<MoneyReply> {
  const reply = await withOrder<MoneyReply>(payload, input.orderId, async (order, req) => {
    if (!order.closedAt) return { ok: true, message: 'Заказ уже в работе.' }
    await saveMoney(payload, order, { closedAt: null, closedBy: null, closeReason: null }, req)
    return { ok: true, message: 'Заказ снова в работе.' }
  })
  if (!reply) return NO_ORDER
  if (reply.ok) await syncPlaces(payload, input.orderId)
  return reply
}
