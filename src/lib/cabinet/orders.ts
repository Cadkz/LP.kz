import type { Payload, Where } from 'payload'
import { CLIENT_STATES } from '@/domain/cabinetOrders.mjs'
import type { InstallmentSettings } from '@/domain/cart.mjs'
import { clientLaunch } from '@/domain/clientLetter.mjs'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { untilText } from '@/domain/invoiceTime.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import type { MoneyState } from '@/domain/orderMoney.mjs'
import type { Order, OrderPayment } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { dueByCard, halykConfig, payPath } from '../halyk'
import {
  type InvoiceAccess,
  invoiceAccess,
  invoicePath,
  invoiceRows,
  loadRequisites,
} from '../invoice'
import { accountOf, bonusLot, marksByOrder } from '../orderMoney/bonus'
import { loadPaymentSettings } from '../paymentSettings'
import { ordersUntil } from '../sales/lessons'
import { exampleBonus, exampleOrders } from './example'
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
  partial: null,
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
        when: item.launchText ? clientLaunch(item.launchText) : null,
        people: item.seats,
      }))
    : [
        {
          title: order.courseTitle ?? 'Курс',
          when: order.launchText ? clientLaunch(order.launchText) : null,
          people: order.seats ?? 1,
        },
      ]

/** Бонусы за полностью оплаченный заказ, пока действуют. */
function orderBonusView(
  order: Order,
  marks: OrderPayment[],
  installment: InstallmentSettings,
  today: string,
): OrderView['bonus'] {
  const lot = bonusLot(order, marks, installment)
  return lot && lot.until >= today ? { amount: lot.amount, until: dayText(lot.until, today) } : null
}

function orderView(
  order: Order,
  context: {
    preview: boolean
    today: string
    invoice: InvoiceAccess
    online: boolean
    /** До какого дня доплатить: номер заказа → дата. */
    until: Map<number, string | null>
  },
): Omit<OrderView, 'bonus'> {
  const state = order.moneyState ?? 'waiting'
  const key = order.invoiceToken ?? ''
  const open = state !== 'closed' && state !== 'refunded'
  const company = order.buyer.type === 'company'
  const invoice =
    open && company && key && context.invoice !== 'off' && invoiceRows(order, 'now').length > 0
      ? invoicePath(order.number, key)
      : null
  const due = key && context.online ? dueByCard(order) : 0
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
        : state === 'partial'
          ? `Остаток нужно оплатить ${untilText(context.until.get(order.id) ?? null)}: ${due ? 'картой здесь или через менеджера' : 'менеджер пришлёт счёт или ссылку'}.`
          : ORDER_STATES[state],
    invoice,
    card: due ? { amount: due, href: context.preview ? null : payPath(order.number, key) } : null,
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

/** «Мои заказы»: заказы и сколько бонусов осталось — положено минус потрачено. */
export type OrdersView = {
  orders: OrderView[]
  bonus: { balance: number; until: string | null }
}

const NO_ORDERS: OrdersView = { orders: [], bonus: { balance: 0, until: null } }

/** Заказы покупателя, новые сверху. Номеров в адресе нет: чужой заказ открыть просто нечем. */
export async function loadOrders(
  payload: Payload,
  { subject, preview }: Viewer,
): Promise<OrdersView> {
  if (subject.kind === 'example')
    return subject.empty
      ? NO_ORDERS
      : { orders: exampleOrders(Date.now()), bonus: exampleBonus(Date.now()) }
  if (subject.kind !== 'email') return NO_ORDERS
  const { docs } = await payload.find({
    collection: 'orders',
    where: ownOrders(subject.emails),
    sort: '-createdAt',
    pagination: false,
    ...options,
  })
  if (!docs.length) return NO_ORDERS
  const [marks, settings, requisites, dates] = await Promise.all([
    payload.find({
      collection: 'order-payments',
      where: { order: { in: docs.map((order) => order.id) } },
      pagination: false,
      ...options,
    }),
    loadPaymentSettings(payload),
    loadRequisites(payload),
    ordersUntil(payload, docs),
  ])
  const today = astanaToday()
  const context = {
    preview,
    today,
    invoice: invoiceAccess(requisites),
    online: halykConfig() !== null,
    until: dates,
  }
  const own = marksByOrder(marks.docs)
  const { balance, until } = accountOf(docs, marks.docs, settings.installment, today)
  return {
    orders: docs.map((order) => ({
      ...orderView(order, context),
      bonus: orderBonusView(order, own.get(order.id) ?? [], settings.installment, today),
    })),
    bonus: { balance, until: until ? dayText(until, today) : null },
  }
}
