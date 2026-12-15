import type { Payload } from 'payload'
import { PAYMENT_LABELS } from '@/domain/order.mjs'
import { MONEY_LABELS } from '@/domain/orderMoney.mjs'
import { DELIVERY_LABELS } from '@/lib/bitrix24Run'
import { formatDateTime, formatKzt } from '@/lib/format'
import type { Order } from '../../../payload-types'
import { AdminTable } from '../AdminTable/AdminTable'

/** Курсы заказа: один — название, несколько — первое и «ещё N». */
function courseText(doc: Order) {
  const items = doc.items ?? []
  if (!items.length) return `${doc.courseTitle ?? '—'} (${doc.seats ?? 0} мест)`
  const first = items[0]?.courseTitle ?? ''
  return items.length > 1 ? `${first} и ещё ${items.length - 1}` : first
}

const idOf = (value: unknown) =>
  value && typeof value === 'object' && 'id' in value ? (value as { id: number }).id : value

/**
 * Последние заказы на странице «Битрикс24 и заявки»: сумма, способ оплаты, покупатель и сделка
 * в Битрикс24 (ссылка) или состояние передачи.
 */
export async function OrdersTable({ payload, host }: { payload: Payload; host: string | null }) {
  const orders = await payload.find({
    collection: 'orders',
    sort: '-createdAt',
    limit: 20,
    depth: 0,
    overrideAccess: true,
  })
  const deliveries = orders.docs.length
    ? await payload.find({
        collection: 'crm-deliveries',
        where: { order: { in: orders.docs.map((doc) => doc.id) } },
        pagination: false,
        depth: 0,
        overrideAccess: true,
      })
    : { docs: [] }
  const byOrder = new Map(deliveries.docs.map((d) => [idOf(d.order), d]))
  return (
    <AdminTable
      id="orders-last"
      title={`Последние заказы: ${orders.totalDocs}`}
      note="Заказ из корзины уходит в Битрикс24 одной сделкой — строка на каждый курс, с контактом покупателя (и компанией, если покупает организация)."
      head={['Номер', 'Когда', 'Курсы', 'Сумма', 'Оплата', 'Покупатель', 'Битрикс24']}
      rows={orders.docs.map((doc) => {
        const delivery = byOrder.get(doc.id)
        const state = delivery ? (DELIVERY_LABELS[delivery.state] ?? delivery.state) : '—'
        const buyer =
          doc.buyer.type === 'company'
            ? `${doc.buyer.company}, ${doc.buyer.phone}`
            : `${doc.buyer.name}, ${doc.buyer.phone}`
        return [
          <a key="n" href={`/admin/collections/orders/${doc.id}`}>
            {doc.number}
          </a>,
          formatDateTime(doc.createdAt),
          courseText(doc),
          doc.payNow
            ? `${formatKzt(doc.total)}, сразу ${formatKzt(doc.payNow)}`
            : formatKzt(doc.total),
          [PAYMENT_LABELS[doc.payment], doc.moneyState && MONEY_LABELS[doc.moneyState]]
            .filter(Boolean)
            .join(': '),
          buyer,
          host && delivery?.externalId ? (
            <a
              key="b"
              href={`https://${host}/crm/deal/details/${delivery.externalId}/`}
              target="_blank"
              rel="noreferrer"
            >
              Сделка №{delivery.externalId}
            </a>
          ) : (
            `${state}${delivery?.lastError ? `: ${delivery.lastError}` : ''}`
          ),
        ]
      })}
      empty="Заказов с сайта пока нет."
    />
  )
}
