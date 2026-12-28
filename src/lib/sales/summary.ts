import type { Payload } from 'payload'
import { KIND_LABELS } from '@/domain/courseRequest.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { morningSummary, type SummaryInput } from '@/domain/morningSummary.mjs'
import { PAYMENT_LABELS } from '@/domain/order.mjs'
import { METHOD_LABELS } from '@/domain/orderMoney.mjs'
import { isLive } from '@/domain/orderPlaces.mjs'
import { astanaClock, summarySince } from '@/domain/reminders.mjs'
import { telegramSummary } from '@/domain/telegramSummary.mjs'
import type { Order } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { mailConfigured, sendMail } from '../mail'
import { siteUrl } from '../seo'
import { telegramConfigured } from '../telegram/api'
import { notify } from '../telegram/notify'
import type { SalesSettings } from './settings'

const options = { overrideAccess: true, depth: 0 } as const

const stamp = (date: Date) => {
  const { day, minutes } = astanaClock(date)
  const [, m, d] = day.split('-')
  return `${d}.${m} ${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
}

/** Курсы, покупатель и телефон заказа — одинаково во всех разделах сводки. */
const orderFacts = (order: Order) => ({
  number: order.number,
  buyer: order.buyer.company || order.buyer.name,
  phone: order.buyer.phone,
  courses:
    (order.items ?? []).map((item) => item.courseTitle).join('; ') || order.courseTitle || '',
})

/**
 * Деньги за период: оплаты картой и действующие отметки менеджера. Доплата — отдельной строкой
 * в тот день, когда её отметили; отменённые отметки в сводку не попадают.
 */
async function loadPayments(payload: Payload, after: string) {
  const mode = siteMode()
  const [cards, marks] = await Promise.all([
    payload.find({
      collection: 'payments',
      where: { and: [{ state: { equals: 'paid' } }, { paidAt: { greater_than: after } }] },
      sort: 'paidAt',
      pagination: false,
      overrideAccess: true,
      depth: 1,
    }),
    payload.find({
      collection: 'order-payments',
      where: {
        and: [
          { state: { equals: 'active' } },
          { what: { not_equals: 'refund' } },
          { createdAt: { greater_than: after } },
        ],
      },
      sort: 'createdAt',
      pagination: false,
      overrideAccess: true,
      depth: 1,
    }),
  ])
  const line = (order: Order, amount: number, how: string) => ({
    ...orderFacts(order),
    amount,
    how,
    left: order.closedAt ? 0 : (order.leftToPay ?? 0),
    promo: order.promoCode ?? null,
  })
  return [
    ...cards.docs.flatMap((card) => {
      const order = card.order
      if (!order || typeof order !== 'object' || order.mode !== mode) return []
      return [line(order, card.amount - (card.refundedAmount ?? 0), 'картой')]
    }),
    ...marks.docs.flatMap((mark) => {
      const order = mark.order
      if (!order || typeof order !== 'object' || order.mode !== mode) return []
      // Бонусы — не деньги: в «всего пришло» им не место.
      if (mark.method === 'bonus') return []
      return [line(order, mark.amount, METHOD_LABELS[mark.method])]
    }),
  ]
}

/** За сколько дней до старта напоминаем менеджеру о недоплате. */
const DEBT_DAYS = 3

/** Старт сегодня или в ближайшие дни, деньги пришли не все: менеджеру — позвонить до старта. */
async function loadDebts(payload: Payload, now: Date) {
  const today = astanaClock(now).day
  const last = dateToDay(new Date(now.getTime() + DEBT_DAYS * 86_400_000).toISOString())
  const { docs: launches } = await payload.find({
    collection: 'launches',
    where: {
      and: [
        { start: { greater_than_equal: `${today}T00:00:00.000Z` } },
        { start: { less_than_equal: `${last}T23:59:59.999Z` } },
        { status: { not_equals: 'cancelled' } },
      ],
    },
    pagination: false,
    ...options,
  })
  if (!launches.length) return []
  const starts = new Map(launches.map((launch) => [launch.id, dateToDay(launch.start)]))
  const { docs } = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { mode: { equals: siteMode() } },
        { moneyState: { equals: 'partial' } },
        { 'items.launch': { in: [...starts.keys()] } },
      ],
    },
    pagination: false,
    ...options,
  })
  return docs
    .map((order) => {
      const days = (order.items ?? []).filter(isLive).flatMap((item) => {
        const id = item.launch && typeof item.launch === 'object' ? item.launch.id : item.launch
        return starts.get(id ?? 0) ?? []
      })
      return { order, day: days.sort()[0] ?? '' }
    })
    .sort((a, b) => a.day.localeCompare(b.day))
    .map(({ order, day }) => ({
      ...orderFacts(order),
      left: order.leftToPay ?? 0,
      start: day.split('-').reverse().slice(0, 2).join('.'),
    }))
}

/** Что пришло с сайта со вчерашних 8:00: заказы, заявки, брошенные корзины, сбои Битрикс24. */
async function loadSummary(payload: Payload, now: Date): Promise<SummaryInput> {
  const since = summarySince(now)
  const after = since.toISOString()
  const mode = siteMode()
  const [payments, debts, orders, requests, drafts, failed] = await Promise.all([
    loadPayments(payload, after),
    loadDebts(payload, now),
    payload.find({
      collection: 'orders',
      where: { and: [{ mode: { equals: mode } }, { createdAt: { greater_than: after } }] },
      sort: 'createdAt',
      pagination: false,
      ...options,
    }),
    payload.find({
      collection: 'course-requests',
      where: { and: [{ mode: { equals: mode } }, { createdAt: { greater_than: after } }] },
      sort: 'createdAt',
      pagination: false,
      ...options,
    }),
    payload.find({
      collection: 'cart-drafts',
      where: { and: [{ mode: { equals: mode } }, { remindedAt: { greater_than: after } }] },
      sort: 'remindedAt',
      pagination: false,
      ...options,
    }),
    payload.count({
      collection: 'crm-deliveries',
      where: { state: { in: ['failed', 'dead'] } },
      overrideAccess: true,
    }),
  ])
  return {
    period: `с ${stamp(since)} до ${stamp(now)}`,
    payments,
    debts,
    orders: orders.docs.map((order) => ({
      ...orderFacts(order),
      total: order.total,
      waiting: !(order.received ?? 0) && !order.closedAt,
      payment: PAYMENT_LABELS[order.payment] ?? order.payment,
      promo: order.promoCode ?? null,
    })),
    requests: requests.docs.map((request) => ({
      number: request.number,
      kind: KIND_LABELS[request.kind] ?? request.kind,
      name: request.contactName,
      phone: request.contactPhone,
      course: request.courseTitle ?? null,
    })),
    drafts: drafts.docs.map((draft) => ({
      name: draft.name ?? '',
      phone: draft.phone,
      courses: draft.courses ?? '',
      total: draft.total ?? 0,
      ordered: draft.state === 'ordered',
    })),
    crmFailed: failed.totalDocs,
    adminUrl: `${siteUrl()}/admin`,
    test: mode === 'demo',
  }
}

async function mailSummary(payload: Payload, input: SummaryInput, settings: SalesSettings) {
  if (!mailConfigured()) return false
  const site = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  const fallback = site.email ? [site.email] : []
  const to = settings.summary.emails.length ? settings.summary.emails : fallback
  if (!to.length) return false
  return (await sendMail({ to, ...morningSummary(input) })).ok
}

/** Сводка в Telegram-группу. `key` — за какой день (или разовая, кнопкой): второй раз не уйдёт. */
export async function telegramSummaryNow(payload: Payload, now: Date, key: string) {
  const input = await loadSummary(payload, now)
  await notify(payload, `summary:${key}`, () => telegramSummary(input))
}

/**
 * Утренняя сводка (GROWTH 6) — в Telegram-группу и на почты из настроек (пусто — на почту
 * компании). Каналы независимы: сбой почты не мешает Telegram. Ушла хоть куда-то — true.
 */
export async function sendMorningSummary(payload: Payload, now: Date, settings: SalesSettings) {
  const telegram = telegramConfigured()
  if (telegram) await telegramSummaryNow(payload, now, astanaClock(now).day)
  const mailed = await mailSummary(payload, await loadSummary(payload, now), settings)
  return telegram || mailed
}
