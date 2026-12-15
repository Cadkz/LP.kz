import { timingSafeEqual } from 'node:crypto'
import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import {
  invoiceAccess,
  invoiceFileName,
  invoiceModel,
  invoiceRows,
  loadRequisites,
} from '@/lib/invoice'
import { renderInvoice } from '@/lib/invoicePdf'

/** Короткий ответ текстом (новый на каждый запрос: тело ответа читается один раз). */
const plain = (text: string, status: number) =>
  new Response(text, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })

/** Ключ из ссылки совпадает с ключом заказа (сравнение без утечки по времени). */
function sameToken(given: string, stored: string | null | undefined) {
  if (!stored) return false
  const a = Buffer.from(given)
  const b = Buffer.from(stored)
  return a.length === b.length && timingSafeEqual(a, b)
}

/**
 * Заказ по ссылке покупателя (номер + ключ) или по ID для вошедшего в админку. Покупателю — счёт
 * на курсы «оплатить сейчас», админке — на все оплачиваемые (после подтверждения мест).
 */
async function findOrder(payload: Payload, request: Request, url: URL) {
  const id = Number(url.searchParams.get('id'))
  if (Number.isSafeInteger(id) && id > 0) {
    const { user } = await payload.auth({ headers: request.headers })
    // Счёт нужен и менеджеру: по нему он выставляет оплату организации.
    if (!user?.role) return null
    const order = await payload.findByID({
      collection: 'orders',
      id,
      disableErrors: true,
      overrideAccess: true,
      depth: 0,
    })
    return order ? { order, scope: 'all' as const } : null
  }
  const number = url.searchParams.get('n') ?? ''
  const token = url.searchParams.get('t') ?? ''
  if (!/^LP-\d{8}-[A-Z0-9]{5}$/.test(number) || !token || token.length > 64) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { number: { equals: number } },
    limit: 1,
    overrideAccess: true,
    depth: 0,
  })
  const order = docs[0]
  return order && sameToken(token, order.invoiceToken) ? { order, scope: 'now' as const } : null
}

/**
 * Счёт на оплату PDF по заказу организации. Строки и сумма — из снимка заказа, реквизиты —
 * из админки. Пока реквизиты не подтверждены, рабочий сайт счёт не выдаёт (тестовая копия —
 * образец с пометкой).
 */
export async function GET(request: Request) {
  const payload = await getPayload({ config })
  const found = await findOrder(payload, request, new URL(request.url))
  const order = found?.order
  if (!found || !order || order.buyer.type !== 'company')
    return plain('Счёт не найден. Проверьте ссылку из письма или со страницы заказа.', 404)
  if (!invoiceRows(order, found.scope).length)
    return plain(
      'В этом заказе нет курсов, за которые можно платить сейчас: счёт выставит менеджер после подтверждения мест.',
      409,
    )
  const state = await loadRequisites(payload)
  const access = invoiceAccess(state)
  if (access === 'off')
    return plain(
      'Счёт по этому заказу пришлёт менеджер: реквизиты учебного центра для счёта ещё не подтверждены.',
      409,
    )
  const pdf = await renderInvoice(invoiceModel(order, state, access, found.scope))
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="${invoiceFileName(order.number)}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}
