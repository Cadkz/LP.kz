import type { Payload, PayloadRequest } from 'payload'
import type { CrmPayment } from '@/domain/integrations'
import {
  isCancelKind,
  isMarkMethod,
  MARK_METHODS,
  markAmount,
  markBlocked,
  readReason,
} from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { askBankNow } from '../halyk'
import { afterCancel, afterMark, orderBonus } from './after'
import { bonusBlocked } from './bonus'
import { withOrder } from './lock'
import { loadMarks, moneyOf, saveMoney } from './recalc'

const options = { overrideAccess: true, depth: 0 } as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Кто нажал: учётная запись и имя, которое останется в истории. */
export type Who = { id: number; name: string }

export type MoneyReply =
  | { ok: true; message: string }
  | { ok: false; status: 400 | 404 | 409 | 502; error: string }

export const fail = (status: 400 | 404 | 409 | 502, error: string): MoneyReply => ({
  ok: false,
  status,
  error,
})

const NO_ORDER = fail(404, 'Заказ не найден.')
const CHANGED = fail(409, 'Заказ только что изменился. Посмотрите новые суммы и повторите.')

/** Запись очереди Битрикс24 об отметке или её отмене — в той же транзакции, что и отметка. */
async function queueCrm(
  payload: Payload,
  req: PayloadRequest,
  order: Order,
  mark: OrderPayment,
  input: { state: CrmPayment['state']; by: string; first: boolean; bonus: number },
) {
  const undo = input.state !== 'paid'
  const key = `${order.idempotencyKey}:mark:${mark.id}${undo ? ':cancel' : ''}`
  const snapshot: CrmPayment = {
    entity: 'payment',
    idempotencyKey: key,
    dealKey: order.idempotencyKey,
    orderNumber: order.number,
    state: input.state,
    amount: mark.amount,
    invoiceId: `отметка ${mark.id}${undo ? ', отмена' : ''}`,
    cardMask: null,
    reference: null,
    at: new Date().toISOString(),
    test: order.mode === 'demo',
    note: mark.cancelReason ?? null,
    manual: {
      by: input.by,
      method: MARK_METHODS[mark.method],
      first: input.first,
      total: order.total,
      left: order.leftToPay ?? 0,
      bonus: input.bonus,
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
 * Отмена отметки менеджера с причиной: запись остаётся в истории, деньги по заказу считаются
 * заново. Оплат картой здесь нет — их подтверждает и возвращает только банк.
 */
export async function cancelMark(
  payload: Payload,
  input: { orderId: number; markId: unknown; kind: unknown; reason: unknown },
  who: Who,
): Promise<MoneyReply> {
  const reason = readReason(input.reason)
  const kind = input.kind
  if (!isCancelKind(kind)) return fail(400, 'Выберите: отметили по ошибке или вернули деньги.')
  if (!reason) return fail(400, 'Напишите причину отмены.')
  const saved = await withOrder(payload, input.orderId, async (order, req) => {
    const mark = (await loadMarks(payload, order.id, req)).find(
      (item) => item.id === Number(input.markId),
    )
    if (!mark) return { reply: fail(404, 'Такой отметки в заказе нет.') }
    if (mark.state === 'cancelled')
      return { reply: { ok: true, message: 'Эта отметка уже отменена.' } as MoneyReply }
    const cancelled = await payload.update({
      collection: 'order-payments',
      id: mark.id,
      data: {
        state: 'cancelled',
        cancelKind: kind,
        cancelReason: reason,
        cancelledByName: who.name,
        cancelledAt: new Date().toISOString(),
      },
      req,
      ...options,
    })
    const { order: next } = await saveMoney(payload, order, {}, req)
    const crmKey = await queueCrm(payload, req, next, cancelled, {
      state: kind === 'refund' ? 'refunded' : 'cancelled',
      by: who.name,
      first: false,
      bonus: 0,
    })
    return { reply: null, order: next, mark: cancelled, crmKey }
  })
  if (!saved) return NO_ORDER
  if (saved.reply) return saved.reply
  await afterCancel(payload, saved.order, saved.mark, saved.crmKey)
  return {
    ok: true,
    message:
      saved.mark.mail === 'sent'
        ? 'Отметка отменена. Клиент раньше получил письмо об оплате — предупредите его сами.'
        : 'Отметка отменена.',
  }
}
