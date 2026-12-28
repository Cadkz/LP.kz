import type { Payload } from 'payload'
import {
  buildInvoice,
  courseInvoiceRow,
  type InvoiceRow,
  missingRequisites,
  type Requisites,
} from '@/domain/invoice.mjs'
import type { Order } from '../../payload-types'
import { siteUrl } from './seo'

/** Тестовая копия выдаёт счёт-образец даже с неподтверждёнными реквизитами — чтобы его было видно. */
const isDemo = () => process.env.APP_MODE === 'demo'

/** Реквизиты для счёта из админки («Заказы и заявки» → «Реквизиты для счёта»). */
export async function loadRequisites(payload: Payload) {
  const doc = await payload.findGlobal({ slug: 'invoice-settings', overrideAccess: true, depth: 0 })
  const requisites: Requisites = {
    name: doc.name ?? '',
    bin: doc.bin ?? '',
    address: (doc.address ?? '').replace(/\s+/g, ' ').trim(),
    bank: doc.bank ?? '',
    iik: doc.iik ?? '',
    bik: doc.bik ?? '',
    kbe: doc.kbe ?? '',
    knp: doc.knp ?? '',
    director: doc.director ?? '',
    vat: doc.vat === '16' ? '16' : 'none',
    note: (doc.note ?? '').trim(),
  }
  return { requisites, confirmed: Boolean(doc.confirmed), missing: missingRequisites(requisites) }
}

export type InvoiceAccess = 'ready' | 'sample' | 'off'

/**
 * Можно ли выдать счёт: реквизиты подтверждены и полные — «ready»; на тестовой копии с полными,
 * но не подтверждёнными — «sample» (с пометкой «образец»); иначе — нет, счёт пришлёт менеджер.
 */
export function invoiceAccess(state: Awaited<ReturnType<typeof loadRequisites>>): InvoiceAccess {
  if (state.missing.length) return 'off'
  if (state.confirmed) return 'ready'
  return isDemo() ? 'sample' : 'off'
}

/** Ссылка на счёт для покупателя и менеджера: номер заказа и случайный ключ (не угадать). */
export function invoicePath(number: string, token: string) {
  return `/api/order/invoice?${new URLSearchParams({ n: number, t: token })}`
}

/** Имя файла счёта латиницей: кириллица в имени вложения ломается в части почтовиков. */
export const invoiceFileName = (number: string) => `schet-${number}.pdf`

export const invoiceUrl = (number: string, token: string) =>
  `${siteUrl()}${invoicePath(number, token)}`

type Snapshot = { code: string | null; period: string; format: string } | null

/**
 * Строки счёта по сохранённому заказу (снимок, не текущие цены). `now` — ссылка покупателя: только
 * курсы «оплатить сейчас» (на остальные счёт выставит менеджер после подтверждения мест); `all` —
 * админка: все оплачиваемые курсы. Сумма строки — то, что платят сейчас: целиком или бронь.
 */
export function invoiceRows(order: Order, scope: 'now' | 'all'): InvoiceRow[] {
  const items = order.items ?? []
  if (!items.length) {
    // Заказ на один курс (до корзины).
    const snapshot = order.launchSnapshot as Snapshot
    return [
      courseInvoiceRow({
        course: order.courseTitle ?? '',
        launch: {
          code: snapshot?.code ?? null,
          period: snapshot?.period ?? order.launchText ?? '',
          format: snapshot?.format ?? '',
        },
        seats: order.seats ?? 1,
        price: order.price ?? 0,
      }),
    ]
  }
  return items.flatMap((item) => {
    const paid = item.path === 'pay' || (scope === 'all' && item.path === 'confirm')
    if (!paid || item.refusedAt || !item.due || !item.seats) return []
    const snapshot = item.launchSnapshot as Snapshot
    const booking = item.mode === 'booking'
    return [
      courseInvoiceRow({
        course: item.courseTitle,
        launch: {
          code: snapshot?.code ?? null,
          period: snapshot?.period ?? item.launchText ?? '',
          format: snapshot?.format ?? '',
        },
        seats: item.seats,
        price: booking ? Math.round(item.due / item.seats) : (item.price ?? 0),
        booking,
      }),
    ]
  })
}

/** Модель счёта по сохранённому заказу. */
export function invoiceModel(
  order: Order,
  state: Awaited<ReturnType<typeof loadRequisites>>,
  access: InvoiceAccess,
  scope: 'now' | 'all' = 'now',
) {
  return buildInvoice(
    {
      number: order.number,
      createdAt: order.createdAt,
      buyer: {
        company: order.buyer.company ?? '',
        bin: order.buyer.bin ?? '',
        address: order.buyer.address ?? '',
      },
      rows: invoiceRows(order, scope),
    },
    state.requisites,
    { sample: access === 'sample' },
  )
}
