import type { Payload, Where } from 'payload'
import { bonusLastDay, CLIENT_STATES, fullPaidAt } from '@/domain/cabinetOrders.mjs'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import type { MoneyState } from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { halykConfig, payableByCard, payPath } from '../halyk'
import {
  type InvoiceAccess,
  invoiceAccess,
  invoicePath,
  invoiceRows,
  loadRequisites,
} from '../invoice'
import { bonusOf } from '../orderMoney/after'
import { loadPaymentSettings } from '../paymentSettings'
import { exampleOrders } from './example'
import type { Subject, Viewer } from './viewer'

const options = { overrideAccess: true, depth: 0 } as const

/** Заказ глазами покупателя. */
export type OrderView = {
  id: number
  number: string
  date: string
  state: MoneyState
  stateLabel: string
  courses: { title: string; when: string | null; people: number }[]
  total: number
  received: number
  left: number
  /** Что делать дальше — одной-двумя фразами. */
  hint: string | null
  invoice: string | null
  /** Оплата картой ещё доступна: сумма и ссылка (у сотрудника в просмотре ссылки нет). */
  card: { amount: number; href: string | null } | null
  bonus: { amount: number; until: string } | null
}

const ORDER_STATES = {
  waiting: 'Менеджер свяжется с вами по оплате.',
  card: null,
  check: 'Сверяем платёж с банком. Менеджер свяжется с вами.',
  partial: 'Остаток нужно оплатить до старта курса: менеджер пришлёт счёт или ссылку.',
  paid: null,
  refunded: null,
  closed: 'Этот заказ закрыт. Если хотите учиться, оформите новый или позвоните нам.',
  none: 'Платить пока ничего не нужно: менеджер свяжется с вами.',
} satisfies Record<MoneyState, string | null>

/** Заказы до корзины (04–07.12) — на один курс, без строк. */
const orderCourses = (order: Order) =>
  order.items?.length
    ? order.items.map((item) => ({
        title: item.courseTitle,
        when: item.launchText ?? null,
        people: item.seats,
      }))
    : [
        {
          title: order.courseTitle ?? 'Курс',
          when: order.launchText ?? null,
          people: order.seats ?? 1,
        },
      ]

/** Бонусы за полностью оплаченный заказ, пока действуют. Не начисляем — показываем, сколько положено. */
function orderBonusView(
  order: Order,
  marks: OrderPayment[],
  installment: Parameters<typeof bonusOf>[2],
  today: string,
): OrderView['bonus'] {
  if (order.moneyState !== 'paid') return null
  const { amount } = bonusOf(order, marks, installment)
  const paid = dateToDay(
    fullPaidAt(order.paymentState === 'paid' ? order.paidAt : null, marks) ?? order.updatedAt,
  )
  const until = bonusLastDay(paid)
  return amount > 0 && until >= today ? { amount, until: dayText(until, today) } : null
}

function orderView(
  order: Order,
  context: { preview: boolean; today: string; invoice: InvoiceAccess; online: boolean },
): Omit<OrderView, 'bonus'> {
  const state = order.moneyState ?? 'waiting'
  const key = order.invoiceToken ?? ''
  const open = state !== 'closed' && state !== 'refunded'
  const company = order.buyer.type === 'company'
  const invoice =
    open && company && key && context.invoice !== 'off' && invoiceRows(order, 'now').length > 0
      ? invoicePath(order.number, key)
      : null
  const payable = key && context.online && order.paymentState !== 'mismatch' && payableByCard(order)
  const received = order.received ?? 0
  const left = order.leftToPay ?? Math.max(0, order.total - received)
  return {
    id: order.id,
    number: order.number,
    date: dayText(dateToDay(order.createdAt), context.today),
    state,
    stateLabel: CLIENT_STATES[state],
    courses: orderCourses(order),
    total: order.total,
    received,
    // По закрытому заказу и после возврата платить нечего.
    left: open ? left : 0,
    hint:
      state === 'waiting' && invoice
        ? 'Оплатите счёт. Место закрепится, когда придут деньги.'
        : ORDER_STATES[state],
    invoice,
    card: payable
      ? { amount: order.payNow ?? 0, href: context.preview ? null : payPath(order.number, key) }
      : null,
  }
}

/** Условие «заказы этого покупателя»: по его почтам и только своего режима сайта. */
const ownOrders = (emails: string[]): Where => ({
  and: [{ 'buyer.email': { in: emails } }, { mode: { equals: siteMode() } }],
})

/** Есть ли заказы на эту почту: у слушателя, за которого платили другие, раздела «Мои заказы» нет. */
export async function hasOrders(payload: Payload, subject: Subject) {
  if (subject.kind === 'example') return !subject.empty
  if (subject.kind !== 'email') return false
  const { totalDocs } = await payload.count({
    collection: 'orders',
    where: ownOrders(subject.emails),
    overrideAccess: true,
  })
  return totalDocs > 0
}

/** Заказы покупателя, новые сверху. Номеров в адресе нет: чужой заказ открыть просто нечем. */
export async function loadOrders(payload: Payload, { subject, preview }: Viewer) {
  if (subject.kind === 'example') return subject.empty ? [] : exampleOrders(Date.now())
  if (subject.kind !== 'email') return []
  const { docs } = await payload.find({
    collection: 'orders',
    where: ownOrders(subject.emails),
    sort: '-createdAt',
    pagination: false,
    ...options,
  })
  if (!docs.length) return []
  const [marks, settings, requisites] = await Promise.all([
    payload.find({
      collection: 'order-payments',
      where: { order: { in: docs.map((order) => order.id) } },
      pagination: false,
      ...options,
    }),
    loadPaymentSettings(payload),
    loadRequisites(payload),
  ])
  const today = astanaToday()
  const context = {
    preview,
    today,
    invoice: invoiceAccess(requisites),
    online: halykConfig() !== null,
  }
  return docs.map((order): OrderView => {
    const own = marks.docs.filter((mark) => {
      const id = mark.order && typeof mark.order === 'object' ? mark.order.id : mark.order
      return id === order.id
    })
    return {
      ...orderView(order, context),
      bonus: orderBonusView(order, own, settings.installment, today),
    }
  })
}
