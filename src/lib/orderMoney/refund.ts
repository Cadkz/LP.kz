import type { Payload, PayloadRequest } from 'payload'
import {
  isMarkMethod,
  isRefundPlace,
  METHOD_LABELS,
  type RefundPlace,
  readReason,
  refundable,
  refundError,
} from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { formatKzt } from '../format'
import { afterCancel } from './after'
import { withOrder } from './lock'
import { queueCrm } from './mark'
import { applyPlace, readSeats } from './places'
import { activeMarks, activeRefunds, loadMarks, moneyOf, saveMoney } from './recalc'
import { CHANGED, fail, type MoneyReply, NO_ORDER, type Who } from './reply'

const options = { overrideAccess: true, depth: 0 } as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const PICK = fail(
  409,
  'Отметьте, кто и от какого курса отказался. Если список изменился — обновите страницу.',
)
const LETTER = 'Письмо клиенту — ниже, в «Письмах о переменах».'

/** Что решил менеджер: что с местом, кто отказался (null — уже отметили) и почему возвращаем. */
export type RefundChoice = { place: RefundPlace; seats: string[] | null; reason: string }

/** Записанный возврат — всё, что нужно дальше: Telegram, сделка, места. */
export type SavedRefund = { order: Order; mark: OrderPayment; crmKey: string }

/**
 * Запись о возврате: сама запись, строки заказа, деньги и очередь Битрикс24 — вместе, под замком заказа.
 * `patch` — что ещё поменялось (возврат на карту меняет сумму оплаты картой). null — выбор мест устарел.
 */
export async function saveRefund(
  payload: Payload,
  req: PayloadRequest,
  order: Order,
  refund: {
    amount: number
    method: OrderPayment['method']
    choice: RefundChoice | null
    key: string
    who: Who | null
    patch?: Partial<Order>
  },
): Promise<SavedRefund | null> {
  const { choice, who } = refund
  const before = moneyOf(order, await loadMarks(payload, order.id, req))
  const change = await applyPlace(
    req,
    order,
    choice?.place ?? null,
    choice ? choice.seats : null,
    before.leftToPay,
  )
  if (!change) return null
  const mark = await payload.create({
    collection: 'order-payments',
    data: {
      order: order.id,
      orderNumber: order.number,
      amount: refund.amount,
      what: 'refund',
      method: refund.method,
      state: 'active',
      place: choice?.place,
      reason: choice?.reason ?? 'Банк сообщил о возврате',
      waived: change.waived,
      refusedItems: change.refused,
      markedBy: who?.id,
      markedByName: who?.name ?? 'Банк',
      key: refund.key,
    },
    req,
    ...options,
  })
  const patch = { ...refund.patch, ...(change.refused.length ? { items: change.items } : {}) }
  const { order: next } = await saveMoney(payload, order, patch, req)
  const crmKey = await queueCrm(payload, req, next, mark, {
    state: 'refunded',
    by: mark.markedByName,
    first: false,
    bonus: 0,
  })
  return { order: next, mark, crmKey }
}

/** Выбор менеджера из запроса; ошибка — готовым ответом. */
export function readChoice(input: { place: unknown; seats: unknown; reason: unknown }) {
  const reason = readReason(input.reason)
  if (!reason) return { error: fail(400, 'Напишите причину возврата.') }
  if (!isRefundPlace(input.place)) return { error: fail(400, 'Выберите, что с местом на курсе.') }
  const choice: RefundChoice = { place: input.place, seats: readSeats(input.seats), reason }
  return { choice }
}

/**
 * «Вернули деньги»: менеджер уже отправил клиенту Kaspi, перевод на счёт или вернул бонусы и записывает
 * это — всю сумму или часть. Сам сайт никому ничего не переводит. Возврат на карту — только из банка
 * (cardRefund.ts).
 */
export async function refundMoney(
  payload: Payload,
  input: {
    orderId: number
    key: unknown
    method: unknown
    amount: unknown
    place: unknown
    seats: unknown
    reason: unknown
    seen: unknown
  },
  who: Who,
): Promise<MoneyReply> {
  const { key, method } = input
  if (typeof key !== 'string' || !UUID.test(key)) return fail(400, 'Обновите страницу заказа.')
  if (!isMarkMethod(method)) return fail(400, 'Выберите, как вернули деньги.')
  const read = readChoice(input)
  if (!read.choice) return read.error
  const { choice } = read
  const saved = await withOrder(payload, input.orderId, async (order, req) => {
    const marks = await loadMarks(payload, order.id, req)
    if (marks.some((mark) => mark.key === key.toLowerCase()))
      return { reply: { ok: true, message: 'Этот возврат уже записан.' } as MoneyReply }
    const before = moneyOf(order, marks)
    if (before.received !== Number(input.seen)) return { reply: CHANGED }
    const available =
      refundable(activeMarks(marks), activeRefunds(marks)).find((row) => row.method === method)
        ?.amount ?? 0
    if (!available)
      return {
        reply: fail(409, `Способом «${METHOD_LABELS[method]}» по заказу ничего не приходило.`),
      }
    const error = refundError(
      { amount: input.amount, place: choice.place },
      { available, received: before.received },
    )
    if (error) return { reply: fail(400, error) }
    const done = await saveRefund(payload, req, order, {
      amount: Number(input.amount),
      method,
      choice,
      key: key.toLowerCase(),
      who,
    })
    return done ? { reply: null, ...done } : { reply: PICK }
  })
  if (!saved) return NO_ORDER
  if (saved.reply) return saved.reply
  await afterCancel(payload, saved.order, saved.mark, saved.crmKey)
  return { ok: true, message: `Возврат ${formatKzt(saved.mark.amount)} записан. ${LETTER}` }
}

export { LETTER as REFUND_LETTER, PICK as PICK_SEATS }
