import { after } from 'next/server'
import type { Payload } from 'payload'
import { KIND_LABELS } from '@/domain/courseRequest.mjs'
import { PAYMENT_LABELS } from '@/domain/order.mjs'
import {
  abandonedMessage,
  cancelledMessage,
  type ManualPaid,
  manualPaidMessage,
  mismatchMessage,
  type OrderInput,
  orderMessage,
  overpaidMessage,
  paidMessage,
  peopleMessage,
  requestMessage,
  surveyMessage,
  type TelegramMessage,
  transferMessage,
  unpaidMessage,
} from '@/domain/telegram.mjs'
import type { CartDraft, CourseRequest, Order } from '../../../payload-types'
import { siteUrl } from '../seo'
import { telegramConfigured } from './api'
import { enqueue, flushTelegram } from './queue'

/** Отправка после ответа клиенту: он не ждёт Telegram. Вне запроса (скрипт) — сразу. */
async function later(work: () => Promise<void>) {
  try {
    after(work)
  } catch {
    await work()
  }
}

/**
 * Событие в Telegram: записать в очередь и отправить сразу. Ошибка ничего не ломает — заказ или
 * заявка уже сохранены, а неотправленное повторит планировщик.
 */
export async function notify(payload: Payload, key: string, build: () => TelegramMessage) {
  if (!telegramConfigured()) return
  try {
    const keys = await enqueue(payload, key, build())
    if (!keys.length) return
    await later(async () => {
      try {
        await flushTelegram(payload, keys)
      } catch (error) {
        console.error('Telegram: сообщение осталось в очереди', error)
      }
    })
  } catch (error) {
    console.error('Telegram: сообщение не записано', error)
  }
}

const adminUrl = (path: string) => `${siteUrl()}/admin/collections/${path}`

function orderInput(order: Order): OrderInput {
  const items = order.items ?? []
  return {
    number: order.number,
    test: order.mode === 'demo',
    items: items.map((item) => ({
      title: item.courseTitle,
      launch: item.launchText ?? null,
      seats: item.seats,
      path: item.path,
    })),
    payment: PAYMENT_LABELS[order.payment] ?? order.payment,
    kaspiAsked: Boolean(order.kaspiAskedAt),
    paying: items.some((item) => item.path === 'pay' || item.path === 'confirm'),
    total: order.total,
    payNow: order.payNow ?? 0,
    rest: order.rest ?? 0,
    buyer: {
      name: order.buyer.name,
      company: order.buyer.company ?? null,
      phone: order.buyer.phone,
      email: order.buyer.email ?? null,
    },
    comment: order.comment ?? null,
    promo: order.promoCode ?? null,
    adminUrl: adminUrl(`orders/${order.id}`),
  }
}

/** Оплата картой. `order` — уже с новым остатком. */
export const notifyPaid = (
  payload: Payload,
  order: Order,
  invoiceId: string,
  paid: { amount: number; first: boolean },
) =>
  notify(payload, `paid:${order.number}:${invoiceId}`, () =>
    paidMessage(orderInput(order), { ...paid, left: order.leftToPay ?? 0 }),
  )

export const notifyMismatch = (payload: Payload, order: Order, amount: number, invoiceId: string) =>
  notify(payload, `mismatch:${order.number}:${invoiceId}`, () =>
    mismatchMessage(orderInput(order), amount),
  )

/** Менеджер отметил оплату (Kaspi, рассрочка, счёт). Ключ — номер отметки: второй раз не уйдёт. */
export const notifyManualPaid = (
  payload: Payload,
  order: Order,
  markId: number,
  mark: ManualPaid,
) =>
  notify(payload, `mark:${order.number}:${markId}`, () =>
    manualPaidMessage(orderInput(order), mark),
  )

export const notifyCancelled = (
  payload: Payload,
  order: Order,
  markId: string,
  cancel: Parameters<typeof cancelledMessage>[1],
) =>
  notify(payload, `mark-cancel:${order.number}:${markId}`, () =>
    cancelledMessage(orderInput(order), cancel),
  )

export const notifyOverpaid = (payload: Payload, order: Order, invoiceId: string) =>
  notify(payload, `overpaid:${order.number}:${invoiceId}`, () =>
    overpaidMessage(orderInput(order), { received: order.received ?? 0, total: order.total }),
  )

/** Новый заказ. Оплата картой на сайте сюда не попадает: придёт «Оплата» или «Заказ не оплачен». */
export const notifyOrder = (payload: Payload, order: Order) =>
  notify(payload, `order:${order.number}`, () => orderMessage(orderInput(order)))

export const notifyUnpaid = (
  payload: Payload,
  order: Order,
  extra: { mailed: boolean; payUrl: string | null },
) => notify(payload, `unpaid:${order.number}`, () => unpaidMessage(orderInput(order), extra))

export const notifyRequest = (payload: Payload, request: CourseRequest, chat: boolean) =>
  notify(payload, `request:${request.number}`, () =>
    requestMessage({
      number: request.number,
      kind: request.kind,
      kindLabel: KIND_LABELS[request.kind] ?? request.kind,
      test: request.mode === 'demo',
      course: request.courseTitle ?? null,
      launch: request.launchText ?? null,
      seats: request.seats ?? null,
      name: request.contactName,
      phone: request.contactPhone,
      email: request.contactEmail ?? null,
      company: request.company ?? null,
      comment: request.comment ?? null,
      chat,
      adminUrl: adminUrl(`course-requests/${request.id}`),
    }),
  )

export const notifyAbandoned = (
  payload: Payload,
  draft: CartDraft,
  extra: { mailed: boolean; restoreUrl: string },
) =>
  notify(payload, `draft:${draft.token}`, () =>
    abandonedMessage({
      name: draft.name ?? '',
      phone: draft.phone,
      email: draft.email ?? null,
      company: draft.buyerType === 'company',
      courses: (draft.courses || 'Курс').split('; '),
      total: draft.total ?? 0,
      promo: draft.promo ?? null,
      test: draft.mode === 'demo',
      ...extra,
    }),
  )

/** Анкета слушателя: оценки и отзыв — сразу в группу; низкая оценка помечена. */
export const notifySurvey = (
  payload: Payload,
  survey: Parameters<typeof surveyMessage>[0] & { id: number },
) => notify(payload, `survey:${survey.id}`, () => surveyMessage(survey))

/** Менеджер перевёл людей в другую группу. */
export const notifyTransfer = (
  payload: Payload,
  order: Order,
  transferId: string,
  move: Parameters<typeof transferMessage>[1],
) =>
  notify(payload, `transfer:${order.number}:${transferId}`, () =>
    transferMessage(orderInput(order), move),
  )

/** Организация вписала сотрудников после оплаты. Ключ — сколько мест осталось: частями — по письму на часть. */
export const notifyPeople = (
  payload: Payload,
  order: Order,
  people: { names: string[]; left: number },
) =>
  notify(payload, `people:${order.number}:${people.left}`, () =>
    peopleMessage({
      number: order.number,
      company: order.buyer.company ?? order.buyer.name,
      courses: (order.items ?? []).map((item) => item.courseTitle),
      test: order.mode === 'demo',
      adminUrl: adminUrl(`orders/${order.id}`),
      ...people,
    }),
  )
