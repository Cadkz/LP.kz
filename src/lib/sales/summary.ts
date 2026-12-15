import type { Payload } from 'payload'
import { KIND_LABELS } from '@/domain/courseRequest.mjs'
import { morningSummary, type SummaryInput } from '@/domain/morningSummary.mjs'
import { PAYMENT_LABELS } from '@/domain/order.mjs'
import { astanaClock, summarySince } from '@/domain/reminders.mjs'
import { telegramSummary } from '@/domain/telegramSummary.mjs'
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

/** Что пришло с сайта со вчерашних 8:00: заказы, заявки, брошенные корзины, сбои Битрикс24. */
async function loadSummary(payload: Payload, now: Date): Promise<SummaryInput> {
  const since = summarySince(now)
  const after = since.toISOString()
  const mode = siteMode()
  const [orders, requests, drafts, failed] = await Promise.all([
    payload.find({
      collection: 'orders',
      where: {
        and: [
          { mode: { equals: mode } },
          { or: [{ createdAt: { greater_than: after } }, { paidAt: { greater_than: after } }] },
        ],
      },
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
    orders: orders.docs.map((order) => ({
      number: order.number,
      buyer: order.buyer.company || order.buyer.name,
      phone: order.buyer.phone,
      courses:
        (order.items ?? []).map((item) => item.courseTitle).join('; ') || order.courseTitle || '',
      total: order.total,
      payNow: order.payNow ?? 0,
      paid: order.paymentState === 'paid',
      paidAmount: order.paidAmount ?? 0,
      booking: (order.items ?? []).some((item) => item.mode === 'booking'),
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
