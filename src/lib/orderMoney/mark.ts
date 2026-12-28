import type { Payload, PayloadRequest } from 'payload'
import type { CrmPayment } from '@/domain/integrations'
import {
  isMarkMethod,
  METHOD_LABELS,
  markAmount,
  markBlocked,
  readReason,
} from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { askBankNow } from '../halyk'
import { afterCancel, afterMark, orderBonus } from './after'
import { bonusBlocked } from './bonus'
import { withOrder } from './lock'
import { activeMarks, activeRefunds, isRefund, loadMarks, moneyOf, saveMoney } from './recalc'
import { CHANGED, fail, type MoneyReply, NO_ORDER, type Who } from './reply'

const options = { overrideAccess: true, depth: 0 } as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const sumOf = (marks: OrderPayment[], method: OrderPayment['method']) =>
  marks.filter((mark) => mark.method === method).reduce((sum, mark) => sum + mark.amount, 0)

/** Запись очереди Битрикс24 об отметке, возврате или отмене — в той же транзакции. */
export async function queueCrm(
  payload: Payload,
  req: PayloadRequest,
  order: Order,
  mark: OrderPayment,
  input: { state: CrmPayment['state']; by: string; first: boolean; bonus: number },
) {
  const undo = input.state !== 'paid'
  // Запись о возврате может быть отменена: у неё в очереди свой ключ.
  const undone = isRefund(mark) && input.state === 'cancelled'
  const key = `${order.idempotencyKey}:mark:${mark.id}${undone ? ':undone' : undo ? ':cancel' : ''}`
  const snapshot: CrmPayment = {
    entity: 'payment',
    idempotencyKey: key,
    dealKey: order.idempotencyKey,
    orderNumber: order.number,
    state: input.state,
    amount: mark.amount,
    invoiceId: `${isRefund(mark) ? 'возврат' : 'отметка'} ${mark.id}${input.state === 'cancelled' ? ', отмена' : ''}`,
    cardMask: null,
    reference: null,
    at: new Date().toISOString(),
    test: order.mode === 'demo',
    note: mark.cancelReason ?? mark.reason ?? null,
    manual: {
      by: input.by,
      method: METHOD_LABELS[mark.method],
      first: input.first,
      total: order.total,
      left: order.leftToPay ?? 0,
      bonus: input.bonus,
      ...(undone ? { undone } : {}),
    },
  }
  await payload.create({
    collection: 'crm-deliveries',
    data: {
      idempotencyKey: key,
      state: 'pending',
      attempts: 0,
      snapshot: structuredClone(snapshot),
    },
    req,
    ...options,
  })
  return key
}

/**
 * Клиент оформил заказ картой и мог заплатить только что: до отметки спрашиваем банк. Банк не
 * ответил — отметить нельзя, иначе за один заказ возьмём деньги дважды.
 */
async function askBank(payload: Payload, orderId: number): Promise<MoneyReply | null> {
  const order = await payload.findByID({
    collection: 'orders',
    id: orderId,
    disableErrors: true,
    ...options,
  })
  if (!order) return NO_ORDER
  if (order.moneyState === 'paid' || order.paymentState === 'refunded') return null
  const result = await askBankNow(payload, order)
  if (result === 'paid')
    return fail(409, 'Банк подтвердил оплату картой по этому заказу — отмечать вручную не нужно.')
  if (result === 'unknown')
    return fail(
      502,
      'Банк не ответил, прошла ли оплата картой. Подождите пару минут и повторите — так клиент не заплатит дважды.',
    )
  return null
}

type MarkInput = {
  orderId: number
  key: unknown
  what: unknown
  amount?: unknown
  method: unknown
  /** Сколько было оплачено на экране у менеджера: отметил другой человек — сумму покажем заново. */
  seen: unknown
}

/**
 * «Оплата получена»: сумма — по заказу на сервере, отметка, заказ и очередь Битрикс24 — одной
 * транзакцией под замком. Повтор того же нажатия находит свою запись по ключу и ничего не делает.
 */
export async function markReceived(
  payload: Payload,
  input: MarkInput,
  who: Who,
): Promise<MoneyReply> {
  const { key, method } = input
  if (typeof key !== 'string' || !UUID.test(key)) return fail(400, 'Обновите страницу заказа.')
  if (!isMarkMethod(method)) return fail(400, 'Выберите, чем заплатил клиент.')
  const bank = await askBank(payload, input.orderId)
  if (bank) return bank
  const saved = await withOrder(payload, input.orderId, async (order, req) => {
    const marks = await loadMarks(payload, order.id, req)
    const same = marks.find((mark) => mark.key === key.toLowerCase())
    if (same) return { repeated: true as const, reply: null }
    const before = moneyOf(order, marks)
    const blocked = markBlocked(before.moneyState)
    if (blocked) return { repeated: false as const, reply: fail(409, blocked) }
    if (before.received !== Number(input.seen)) return { repeated: false as const, reply: CHANGED }
    const sum = markAmount(input, order, before)
    if (!sum.ok) return { repeated: false as const, reply: fail(400, sum.error) }
    if (method === 'bonus') {
      const error = await bonusBlocked(payload, order, sum.amount, req)
      if (error) return { repeated: false as const, reply: fail(409, error) }
    }
    const mark = await payload.create({
      collection: 'order-payments',
      data: {
        order: order.id,
        orderNumber: order.number,
        amount: sum.amount,
        what: sum.what,
        method,
        state: 'active',
        markedBy: who.id,
        markedByName: who.name,
        key: key.toLowerCase(),
      },
      req,
      ...options,
    })
    const { order: next, money } = await saveMoney(payload, order, {}, req)
    const first = before.received === 0
    const bonus =
      money.moneyState === 'paid' ? (await orderBonus(payload, next, [mark, ...marks])).amount : 0
    const crmKey = await queueCrm(payload, req, next, mark, {
      state: 'paid',
      by: who.name,
      first,
      bonus,
    })
    return { repeated: false as const, reply: null, order: next, mark, first, bonus, crmKey }
  })
  if (!saved) return NO_ORDER
  if (saved.reply) return saved.reply
  if (saved.repeated || !saved.mark) return { ok: true, message: 'Эта оплата уже отмечена.' }
  const mail = await afterMark(payload, saved.order, saved.mark, saved)
  return {
    ok: true,
    message:
      mail === 'sent'
        ? 'Оплата отмечена, письмо клиенту отправлено.'
        : mail === 'failed'
          ? 'Оплата отмечена, но письмо клиенту не ушло — сообщите ему сами.'
          : 'Оплата отмечена. Письма не было: у клиента нет почты или почта сайта не настроена.',
  }
}

/**
 * Отмена ошибочной записи с причиной: отметки об оплате или возврата. Запись остаётся в истории, деньги
 * считаются заново. Вернули деньги клиенту — это не отмена, а возврат (refund.ts). Возврат на карту
 * записал банк — его не отменить.
 */
export async function cancelMark(
  payload: Payload,
  input: { orderId: number; markId: unknown; reason: unknown },
  who: Who,
): Promise<MoneyReply> {
  const reason = readReason(input.reason)
  if (!reason) return fail(400, 'Напишите причину отмены.')
  const saved = await withOrder(payload, input.orderId, async (order, req) => {
    const marks = await loadMarks(payload, order.id, req)
    const mark = marks.find((item) => item.id === Number(input.markId))
    if (!mark) return { reply: fail(404, 'Такой записи в заказе нет.') }
    if (mark.state === 'cancelled')
      return { reply: { ok: true, message: 'Эта запись уже отменена.' } as MoneyReply }
    if (mark.method === 'card')
      return { reply: fail(409, 'Возврат на карту подтвердил банк — отменить его нельзя.') }
    // Часть этих денег уже вернули клиенту: без отметки возврат повиснет в воздухе.
    if (!isRefund(mark)) {
      const left = marks.filter((item) => item.id !== mark.id)
      const enough = activeRefunds(left)
        .filter((item) => item.method === mark.method)
        .reduce((sum, item) => sum - item.amount, sumOf(activeMarks(left), mark.method))
      if (enough < 0)
        return {
          reply: fail(409, 'По этой оплате записан возврат. Сначала отмените запись о возврате.'),
        }
    }
    const cancelled = await payload.update({
      collection: 'order-payments',
      id: mark.id,
      data: {
        state: 'cancelled',
        cancelKind: 'mistake',
        cancelReason: reason,
        cancelledByName: who.name,
        cancelledAt: new Date().toISOString(),
      },
      req,
      ...options,
    })
    // Возврат записали по ошибке — курсы, от которых «отказались», снова действуют.
    const back = new Set(Array.isArray(mark.refusedItems) ? mark.refusedItems.map(String) : [])
    const items = back.size
      ? {
          items: order.items?.map((item) =>
            back.has(String(item.id)) ? { ...item, refusedAt: null } : item,
          ),
        }
      : {}
    const { order: next } = await saveMoney(payload, order, items, req)
    const crmKey = await queueCrm(payload, req, next, cancelled, {
      state: 'cancelled',
      by: who.name,
      first: false,
      bonus: 0,
    })
    return { reply: null, order: next, mark: cancelled, crmKey }
  })
  if (!saved) return NO_ORDER
  if (saved.reply) return saved.reply
  await afterCancel(payload, saved.order, saved.mark, saved.crmKey)
  if (isRefund(saved.mark))
    return { ok: true, message: 'Запись о возврате отменена, деньги и место посчитаны заново.' }
  return {
    ok: true,
    message:
      saved.mark.mail === 'sent'
        ? 'Отметка отменена. Клиент раньше получил письмо об оплате — предупредите его сами.'
        : 'Отметка отменена.',
  }
}
