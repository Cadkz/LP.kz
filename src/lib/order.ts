import { createHash, randomBytes, randomInt } from 'node:crypto'
import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
} from 'payload'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import type { CrmDeal } from '@/domain/integrations'
import { monthlyPayment, saleState } from '@/domain/launchSync.mjs'
import {
  makeOrderNumber,
  ORDER_CONSENT_TEXT,
  ORDER_CONSENT_VERSION,
  ORDER_SEATS_MAX,
  type OrderRequest,
  orderTotal,
  PAYMENT_LABELS,
  readOrderLaunch,
  validateOrder,
} from '@/domain/order.mjs'
import type { Course, Launch } from '../../payload-types'
import { launchText, siteMode } from './courseRequest'
import { invoiceAccess, invoiceUrl, loadRequisites } from './invoice'

const options = { overrideAccess: true, depth: 0 } as const

/** Больше стольких заказов с одного телефона за час — отказ (как у заявок). */
const HOURLY_PHONE_LIMIT = 5

export type OrderResult =
  | { status: 'invalid'; errors: Record<string, string> }
  | { status: 'unavailable'; course: string | null }
  | { status: 'price_changed'; price: number; total: number }
  | { status: 'rate_limited' }
  | { status: 'key_conflict' }
  | {
      status: 'created'
      repeated: boolean
      number: string
      idempotencyKey: string
      total: number
      payment: OrderRequest['payment']
      email: string
      invoice: string | null
    }

/** Отпечаток данных формы: тот же ключ с другими данными — не повтор, а ошибка (409). */
function fingerprint(request: OrderRequest) {
  const { expectedTotal: _total, page: _page, ...rest } = request
  return createHash('sha256').update(JSON.stringify(rest)).digest('hex')
}

/** Запуск с курсом: курс опубликован, иначе null. */
async function loadLaunch(payload: Payload, id: number) {
  const launch = await payload.findByID({
    collection: 'launches',
    id,
    disableErrors: true,
    overrideAccess: true,
    depth: 1,
  })
  const course = launch?.course && typeof launch.course === 'object' ? launch.course : null
  if (!launch || !course || course.status !== 'published') return null
  return { launch, course }
}

/** Рассрочка курса: срок, если включена галочка. */
const installmentMonths = (course: Course) =>
  course.installment?.enabled ? (course.installment.months ?? null) : null

/** Сколько мест можно взять в одном заказе: не больше группы и не больше 50. */
export const seatsLimit = (launch: Pick<Launch, 'seatsMax'>) =>
  Math.min(
    ORDER_SEATS_MAX,
    launch.seatsMax && launch.seatsMax > 0 ? launch.seatsMax : ORDER_SEATS_MAX,
  )

/** Уже сохранённый заказ с этим ключом: повтор той же формы. */
async function findByKey(payload: Payload, key: string) {
  const { docs } = await payload.find({
    collection: 'orders',
    where: { idempotencyKey: { equals: key } },
    limit: 1,
    ...options,
  })
  return docs[0] ?? null
}

type Built = {
  request: OrderRequest
  course: Course
  launch: Launch
  price: number
  total: number
  months: number | null
  monthly: number | null
}

/** Снимок для сделки в Битрикс24. */
function toCrmDeal(built: Built, number: string, at: string, invoice: string | null): CrmDeal {
  const { request, course, launch, price, total, months, monthly } = built
  const shown = launchText(launch)
  return {
    entity: 'deal',
    idempotencyKey: request.idempotencyKey,
    orderNumber: number,
    course: course.title,
    launch: { code: launch.code ?? null, period: shown.period, format: shown.format, price },
    seats: request.seats,
    totalKzt: String(total),
    payment: {
      method: request.payment,
      label: PAYMENT_LABELS[request.payment],
      months: request.payment === 'kaspi-credit' ? months : null,
      monthly: request.payment === 'kaspi-credit' ? monthly : null,
    },
    buyer: {
      type: request.buyer.type,
      name: request.buyer.name,
      phone: request.buyer.phone,
      email: request.buyer.email,
      company: request.buyer.company || null,
      bin: request.buyer.bin || null,
      address: request.buyer.address || null,
    },
    listeners: request.listeners.map(({ name, phone, email }) => ({ name, phone, email })),
    comment: request.comment || null,
    consent: { accepted: true, at, version: ORDER_CONSENT_VERSION },
    source: { button: 'Оформить заказ', page: request.page },
    invoiceUrl: invoice,
  }
}

/** Заказ и запись очереди Битрикс24 — одной транзакцией. */
async function persist(payload: Payload, built: Built, hash: string, print: string) {
  const { request, course, launch, price, total, months, monthly } = built
  const now = new Date()
  const number = makeOrderNumber(now, randomInt)
  const token = randomBytes(24).toString('base64url')
  const access =
    request.payment === 'invoice' ? invoiceAccess(await loadRequisites(payload)) : 'off'
  const invoice = access === 'off' ? null : invoiceUrl(number, token)
  const shown = launchText(launch)
  const credit = request.payment === 'kaspi-credit'
  const req = await createLocalReq({}, payload)
  const owner = await initTransaction(req)
  try {
    const created = await payload.create({
      collection: 'orders',
      data: {
        number,
        mode: siteMode(),
        course: course.id,
        launch: launch.id,
        courseTitle: course.title,
        launchText: [launch.code, shown.period, shown.format].filter(Boolean).join(', '),
        launchSnapshot: { code: launch.code ?? null, period: shown.period, format: shown.format },
        seats: request.seats,
        price,
        total,
        payment: request.payment,
        installmentMonths: credit ? months : undefined,
        installmentMonthly: credit ? monthly : undefined,
        buyer: request.buyer,
        listeners: request.listeners.map(({ name, phone, email }) => ({ name, phone, email })),
        comment: request.comment || undefined,
        page: request.page ?? undefined,
        consent: {
          accepted: true,
          at: now.toISOString(),
          version: ORDER_CONSENT_VERSION,
          text: ORDER_CONSENT_TEXT,
        },
        idempotencyKey: request.idempotencyKey,
        fingerprint: print,
        invoiceToken: token,
        clientHash: hash || undefined,
      },
      req,
      ...options,
    })
    await payload.create({
      collection: 'crm-deliveries',
      data: {
        idempotencyKey: request.idempotencyKey,
        order: created.id,
        state: 'pending',
        attempts: 0,
        snapshot: structuredClone(toCrmDeal(built, number, now.toISOString(), invoice)),
      },
      req,
      ...options,
    })
    if (owner) await commitTransaction(req)
    return { order: created, invoice: access === 'off' ? null : token }
  } catch (error) {
    if (owner) await killTransaction(req)
    throw error
  }
}

/**
 * Оформление заказа: проверка формы, повтор по ключу, лимит частоты, запуск ещё в продаже,
 * сверка суммы, сохранение заказа вместе с записью очереди сделки. Цена и сумма — только
 * из базы; сумму из браузера сверяем, но в расчёт не берём.
 */
export async function submitOrder(
  payload: Payload,
  raw: unknown,
  hash: string,
): Promise<OrderResult> {
  const head = readOrderLaunch(raw)
  if (!head.ok) return { status: 'invalid', errors: head.errors }
  const found = await loadLaunch(payload, head.launch)
  if (!found) return { status: 'unavailable', course: null }
  const { launch, course } = found
  const months = installmentMonths(course)
  const checked = validateOrder(raw, { installment: Boolean(months), seatsMax: seatsLimit(launch) })
  if (!checked.ok) return { status: 'invalid', errors: checked.errors }
  const request = checked.value
  const print = fingerprint(request)

  const existing = await findByKey(payload, request.idempotencyKey)
  if (existing) {
    if (existing.fingerprint !== print) return { status: 'key_conflict' }
    return {
      status: 'created',
      repeated: true,
      number: existing.number,
      idempotencyKey: request.idempotencyKey,
      total: existing.total,
      payment: request.payment,
      email: existing.buyer.email,
      invoice:
        request.payment === 'invoice' && invoiceAccess(await loadRequisites(payload)) !== 'off'
          ? (existing.invoiceToken ?? null)
          : null,
    }
  }
  const recent = await payload.count({
    collection: 'orders',
    where: {
      and: [
        { 'buyer.phone': { equals: request.buyer.phone } },
        { createdAt: { greater_than: new Date(Date.now() - 3_600_000).toISOString() } },
      ],
    },
    overrideAccess: true,
  })
  if (recent.totalDocs >= HOURLY_PHONE_LIMIT) return { status: 'rate_limited' }

  const price = launch.price ?? 0
  if (saleState(launch, astanaToday()) !== 'sale' || price <= 0)
    return { status: 'unavailable', course: course.slug ?? null }
  const total = orderTotal(price, request.seats)
  if (total !== request.expectedTotal) return { status: 'price_changed', price, total }

  const built = {
    request,
    course,
    launch,
    price,
    total,
    months,
    monthly: monthlyPayment(total, months),
  }
  const saved = await persist(payload, built, hash, print)
  return {
    status: 'created',
    repeated: false,
    number: saved.order.number,
    idempotencyKey: request.idempotencyKey,
    total,
    payment: request.payment,
    email: request.buyer.email,
    invoice: saved.invoice,
  }
}
