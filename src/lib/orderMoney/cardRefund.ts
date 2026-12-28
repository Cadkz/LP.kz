import type { Payload } from 'payload'
import { readPaymentStatus } from '@/domain/halykEpay.mjs'
import { isLive } from '@/domain/orderPlaces.mjs'
import type { Order, Payment } from '../../../payload-types'
import { formatKzt } from '../format'
import { halykClient, halykConfig } from '../halyk'
import { syncPlaces } from '../sales/places'
import { afterCancel } from './after'
import { withOrder } from './lock'
import { applyPlace } from './places'
import { activeRefunds, loadMarks, moneyOf, saveMoney } from './recalc'
import {
  PICK_SEATS,
  REFUND_LETTER,
  type RefundChoice,
  readChoice,
  type SavedRefund,
  saveRefund,
} from './refund'
import { fail, type MoneyReply, NO_ORDER, type Who } from './reply'

const options = { overrideAccess: true, depth: 0 } as const

/** Сколько по платежу банк уже вернул: до 28.12.2026 сумма не записывалась — возврат был всего платежа. */
const returnedBy = (payment: Payment) =>
  payment.refundedAmount ?? (payment.state === 'refunded' ? payment.amount : 0)

/**
 * Банк ответил, что вернул по платежу `total` тенге. Записываем разницу с тем, что уже знаем: повторный
 * ответ ничего не добавит. Решения менеджера нет (банк сообщил сам) — деньги вернули целиком, значит
 * клиент отказался; вернули часть — место остаётся за клиентом, пока менеджер не решит.
 */
export async function recordCardRefund(
  payload: Payload,
  paymentId: number,
  total: number,
  decision: { choice: RefundChoice; who: Who } | null,
): Promise<SavedRefund | 'known' | 'pick'> {
  const found = await payload.findByID({
    collection: 'payments',
    id: paymentId,
    disableErrors: true,
    ...options,
  })
  const owner = found?.order
  const orderId = owner && typeof owner === 'object' ? owner.id : owner
  if (!orderId) return 'known'
  const saved = await withOrder<SavedRefund | 'known' | 'pick'>(
    payload,
    orderId,
    async (order, req) => {
      const { docs } = await payload.find({
        collection: 'payments',
        where: { and: [{ order: { equals: orderId } }, { state: { in: ['paid', 'refunded'] } }] },
        pagination: false,
        req,
        ...options,
      })
      const payment = docs.find((doc) => doc.id === paymentId)
      const amount = payment ? Math.min(total, payment.amount) - returnedBy(payment) : 0
      if (!payment || amount <= 0) return 'known' as const
      // Сколько по карте осталось у центра: у каждого платежа — без возвращённого.
      const paidAmount = docs.reduce(
        (sum, doc) => sum + doc.amount - returnedBy(doc) - (doc.id === paymentId ? amount : 0),
        0,
      )
      const left = moneyOf(order, await loadMarks(payload, order.id, req)).received - amount
      const own = seatKeys(order)
      const choice =
        decision?.choice ??
        (left <= 0
          ? { place: 'leave' as const, seats: own, reason: 'Банк сообщил о возврате' }
          : null)
      const done = await saveRefund(payload, req, order, {
        amount,
        method: 'card',
        choice,
        key: `card:${payment.id}:${returnedBy(payment) + amount}`,
        who: decision?.who ?? null,
        patch: { paymentState: paidAmount > 0 ? 'paid' : 'refunded', paidAmount },
      })
      if (!done) return 'pick' as const
      await payload.update({
        collection: 'payments',
        id: payment.id,
        data: {
          refundedAmount: returnedBy(payment) + amount,
          state: returnedBy(payment) + amount >= payment.amount ? 'refunded' : 'paid',
        },
        req,
        ...options,
      })
      return done
    },
  )
  if (!saved || typeof saved === 'string') return saved ?? 'known'
  await afterCancel(payload, saved.order, saved.mark, saved.crmKey)
  return saved
}

const seatKeys = (order: Order) =>
  (order.items ?? [])
    .filter(isLive)
    .flatMap((item) => Array.from({ length: item.seats }, (_, i) => `${item.id}:${i}`))

/** Банк сообщил о возврате сам, а менеджер ещё не сказал, что с местом, — записываем его решение. */
async function decide(payload: Payload, orderId: number, choice: RefundChoice, who: Who) {
  return withOrder(payload, orderId, async (order, req) => {
    const marks = await loadMarks(payload, order.id, req)
    const open = activeRefunds(marks).find((mark) => mark.method === 'card' && !mark.place)
    if (!open) return null
    const change = await applyPlace(
      req,
      order,
      choice.place,
      choice.seats,
      moneyOf(order, marks).leftToPay,
    )
    if (!change) return 'pick' as const
    const mark = await payload.update({
      collection: 'order-payments',
      id: open.id,
      data: {
        place: choice.place,
        reason: choice.reason,
        waived: change.waived,
        refusedItems: change.refused,
        markedBy: who.id,
        markedByName: who.name,
      },
      req,
      ...options,
    })
    await saveMoney(payload, order, change.refused.length ? { items: change.items } : {}, req)
    return mark
  })
}

const NOT_YET =
  'Банк ещё не показывает возврат по этому заказу. Сначала верните деньги в кабинете банка, потом нажмите ещё раз.'

/**
 * «Проверить возврат в банке» (№ 42): сайт только спрашивает банк о каждом оплаченном платеже заказа.
 * Деньги возвращают в кабинете банка; «возвращено» и сумму ставит ответ банка, а менеджер говорит, что с
 * местом и почему.
 */
export async function checkBankRefund(
  payload: Payload,
  input: { orderId: number; place: unknown; seats: unknown; reason: unknown },
  who: Who,
): Promise<MoneyReply> {
  const read = readChoice(input)
  if (!read.choice) return read.error
  const { choice } = read
  const order = await payload.findByID({
    collection: 'orders',
    id: input.orderId,
    disableErrors: true,
    ...options,
  })
  if (!order) return NO_ORDER
  const { docs } = await payload.find({
    collection: 'payments',
    where: { and: [{ order: { equals: order.id } }, { state: { equals: 'paid' } }] },
    sort: '-paidAt',
    pagination: false,
    ...options,
  })
  const client = halykClient()
  const config = halykConfig()
  const own = docs.filter((payment) => payment.env === config?.mode)
  let returned = 0
  let silent = false
  // Решение о местах применяем один раз: брони и остаток — два платежа, а отказ один.
  let current: RefundChoice = choice
  for (const payment of own) {
    if (!client) break
    try {
      const answer = readPaymentStatus(await client.status(payment.invoiceId), {
        amount: payment.amount,
        terminalId: client.terminalId,
      })
      if (answer.state !== 'refunded') continue
      const saved = await recordCardRefund(payload, payment.id, answer.refunded ?? payment.amount, {
        choice: current,
        who,
      })
      if (saved === 'pick') return PICK_SEATS
      if (saved === 'known') continue
      returned += saved.mark.amount
      if (current.place === 'leave') current = { ...current, seats: null }
    } catch (error) {
      silent = true
      console.error('Halyk ePay: проверка возврата', error instanceof Error ? error.message : error)
    }
  }
  if (returned)
    return {
      ok: true,
      message: `Банк подтвердил возврат ${formatKzt(returned)}. ${REFUND_LETTER}`,
    }
  const decided = await decide(payload, order.id, choice, who)
  if (decided === 'pick') return PICK_SEATS
  if (decided) {
    await syncPlaces(payload, order.id)
    return { ok: true, message: `Записали, что с местом. ${REFUND_LETTER}` }
  }
  if (silent) return fail(502, 'Банк не ответил. Подождите пару минут и повторите.')
  if (!own.length)
    return fail(
      409,
      docs.length
        ? 'Этот платёж прошёл в другом режиме оплаты (тестовом или настоящем) — сейчас банк о нём не спросить.'
        : 'Оплаты картой, которую можно вернуть, по этому заказу нет.',
    )
  return fail(409, NOT_YET)
}
