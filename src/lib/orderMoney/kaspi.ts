import type { Payload } from 'payload'
import { attemptBusy } from '@/domain/halykEpay.mjs'
import type { CrmPayment } from '@/domain/integrations'
import type { Order } from '../../../payload-types'
import { passToCrm } from '../crm/pass'
import { askBankNow, halykConfig, orderByKey } from '../halyk'
import { sendOrderMail } from '../orderMail'
import { notifyOrder } from '../telegram/notify'
import { withOrder } from './lock'
import { saveMoney } from './recalc'

const options = { overrideAccess: true, depth: 0 } as const

/**
 * Можно ли вместо карты попросить счёт в Kaspi.kz на этот же заказ: частное лицо выбрало карту, и денег
 * по заказу ещё нет. Организации платят по счёту на компанию; остаток после брони — через менеджера.
 */
export const canAskKaspi = (order: Order) =>
  order.payment === 'card' &&
  order.moneyState === 'card' &&
  order.buyer.type === 'person' &&
  (order.received ?? 0) === 0

export type KaspiResult = 'asked' | 'paid' | 'busy' | 'bank_error' | 'not_found' | 'not_allowed'

/** Незаконченные попытки карты: банк ещё работает с платежом — Kaspi предлагать рано. */
async function cardBusy(payload: Payload, order: Order) {
  const { docs } = await payload.find({
    collection: 'payments',
    where: {
      and: [
        { order: { equals: order.id } },
        { state: { equals: 'new' } },
        { env: { equals: halykConfig()?.mode ?? 'test' } },
      ],
    },
    pagination: false,
    ...options,
  })
  const now = new Date()
  return docs.some((attempt) => attemptBusy(attempt, now))
}

/** Запись для сделки: менеджеру — дело «выставить счёт в Kaspi.kz». */
async function queueCrm(payload: Payload, order: Order) {
  const key = `${order.idempotencyKey}:kaspi`
  const snapshot: CrmPayment = {
    entity: 'payment',
    idempotencyKey: key,
    dealKey: order.idempotencyKey,
    orderNumber: order.number,
    state: 'kaspi',
    amount: order.payNow ?? 0,
    invoiceId: 'счёт в Kaspi.kz',
    cardMask: null,
    reference: null,
    at: new Date().toISOString(),
    test: order.mode === 'demo',
    note: null,
  }
  await payload.create({
    collection: 'crm-deliveries',
    data: { idempotencyKey: key, state: 'pending', attempts: 0, snapshot: { ...snapshot } },
    ...options,
  })
  return key
}

/**
 * «Получить счёт в Kaspi.kz» на странице оплаты (аудит 28.12.2026, № 2): карта не прошла, а второй
 * заказ не нужен. Сначала спрашиваем банк про все попытки: оплачено — так и скажем, банк не ответил или
 * ещё думает — Kaspi не предлагаем. Потом под замком меняем способ оплаты этого же заказа: картой его
 * больше не оплатить, менеджеру уходит сообщение и дело. Повторное нажатие ничего не меняет.
 */
export async function askKaspi(
  payload: Payload,
  number: string,
  key: string,
): Promise<KaspiResult> {
  const order = await orderByKey(payload, number, key)
  if (!order) return 'not_found'
  if (order.kaspiAskedAt && order.payment === 'kaspi') return 'asked'
  if (order.moneyState === 'paid') return 'paid'
  if (!canAskKaspi(order)) return 'not_allowed'
  const bank = await askBankNow(payload, order)
  if (bank === 'paid') return 'paid'
  if (bank === 'unknown') return 'bank_error'

  const saved = await withOrder(payload, order.id, async (fresh, req) => {
    if (fresh.kaspiAskedAt && fresh.payment === 'kaspi') return { state: 'asked' as const }
    if (!canAskKaspi(fresh)) return { state: 'not_allowed' as const }
    if (await cardBusy(payload, fresh)) return { state: 'busy' as const }
    const patch = { payment: 'kaspi' as const, kaspiAskedAt: new Date().toISOString() }
    const next = await saveMoney(payload, fresh, patch, req)
    return { state: 'asked' as const, order: next.order }
  })
  if (!saved) return 'not_found'
  if (saved.order) await afterAsked(payload, saved.order)
  return saved.state
}

/** Способ уже сменён: сбой письма, Telegram или Битрикс24 его не отменяет. */
async function afterAsked(payload: Payload, order: Order) {
  try {
    await notifyOrder(payload, order)
    await passToCrm(payload, await queueCrm(payload, order))
    await sendOrderMail(payload, order.number)
  } catch (error) {
    console.error('Счёт в Kaspi вместо карты: сообщения отправлены не все', error)
  }
}
