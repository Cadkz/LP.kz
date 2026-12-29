import type { Payload } from 'payload'
import type { PayWaitingInfo } from '@/components/PayWaiting/PayWaiting'
import { waitingText } from '@/domain/cart.mjs'
import { kaspiInvoiceText } from '@/domain/invoiceTime.mjs'
import { phoneLabel } from '@/domain/phone.mjs'
import type { Order } from '../../payload-types'
import { dueByCard } from './halyk'
import { invoiceAccess, invoicePath, invoiceRows, loadRequisites } from './invoice'
import { orderWaiting } from './orderWaiting'

/**
 * Счёт в Kaspi.kz: тот же день и час, что назвала корзина, — от времени заказа, а если счёт попросили
 * вместо карты, от этой просьбы (аудит 28.12.2026, № 38). Заказ не ждёт счёта в Kaspi — null.
 */
export function kaspiNote(order: Order, hours: string | null, now = new Date()) {
  if (order.moneyState !== 'waiting') return null
  if (order.payment !== 'kaspi' && order.payment !== 'kaspi-credit') return null
  return kaspiInvoiceText({
    asked: new Date(order.kaspiAskedAt ?? order.createdAt),
    hours,
    phone: phoneLabel(order.buyer.phone),
    credit: order.payment === 'kaspi-credit',
    now,
  })
}

/** Чего ждёт заказ, который сейчас не оплатить картой на сайте; платят картой или уже платили — null. */
export async function payWaiting(
  payload: Payload,
  order: Order,
  hours: string | null,
): Promise<PayWaitingInfo | null> {
  const info = {
    amount: order.payNow ?? 0,
    invoice: null,
    insteadOfCard: Boolean(order.kaspiAskedAt),
  }
  if (order.moneyState === 'none')
    return {
      ...info,
      kind: 'application',
      text: `Платить сейчас ничего не нужно. ${waitingText(orderWaiting(order))}`,
    }
  if (order.moneyState !== 'waiting') return null
  const kaspi = kaspiNote(order, hours)
  if (kaspi) return { ...info, kind: 'kaspi', text: kaspi }
  if (order.payment === 'invoice') {
    const access = invoiceAccess(await loadRequisites(payload))
    const ready = access !== 'off' && order.invoiceToken && invoiceRows(order, 'now').length > 0
    return {
      ...info,
      kind: 'invoice',
      text: ready
        ? 'Счёт можно скачать здесь, он же — в письме о заказе.'
        : 'Счёт пришлём на почту, когда подтвердим места.',
      invoice: ready ? invoicePath(order.number, order.invoiceToken ?? '') : null,
    }
  }
  // Картой уже можно — это обычная страница оплаты.
  if (dueByCard(order) > 0) return null
  return {
    ...info,
    amount: 0,
    kind: 'confirm',
    text: 'Менеджер уточнит места и пришлёт ссылку на оплату картой.',
  }
}
