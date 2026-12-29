import { createHash, randomBytes, randomInt } from 'node:crypto'
import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
} from 'payload'
import {
  cartSums,
  forBuyer,
  installmentPlan,
  isPaidPath,
  lineBonus,
  linePayment,
} from '@/domain/cart.mjs'
import {
  type CartMethod,
  type CartOrderRequest,
  readCartHead,
  validateCartOrder,
} from '@/domain/cartOrder.mjs'
import type { CrmDeal, CrmDealLine } from '@/domain/integrations'
import { makeOrderNumber, orderConsent, PAYMENT_LABELS } from '@/domain/order.mjs'
import { type CartCourse, type CartLine, lineInfo, quoteCart } from './cart'
import { siteMode } from './courseRequest'
import { countCourseEvent } from './courseStats'
import { payPath } from './halyk'
import { invoiceAccess, invoiceUrl, loadRequisites } from './invoice'
import { cardOnline, loadPaymentSettings } from './paymentSettings'
import { markDraftsOrdered } from './sales/drafts'
import { notifyOrder } from './telegram/notify'

/** Ссылка на оплату картой: способ «картой», есть что платить сейчас, оплата на сайте включена. */
const payLink = (
  payment: CartMethod,
  payNow: number,
  number: string,
  key: string | null | undefined,
) => (payment === 'card' && payNow > 0 && key && cardOnline() ? payPath(number, key) : null)

const options = { overrideAccess: true, depth: 0 } as const

/** Больше стольких заказов с одного телефона за час — отказ (как у заявок). */
const HOURLY_PHONE_LIMIT = 5

export type CartOrderResult =
  | { status: 'invalid'; errors: Record<string, string> }
  | { status: 'changed' }
  | { status: 'price_changed'; payNow: number; total: number }
  | { status: 'rate_limited' }
  | { status: 'key_conflict' }
  | {
      status: 'created'
      repeated: boolean
      number: string
      idempotencyKey: string
      payNow: number
      total: number
      /** Бонусы клиенту после полной оплаты (без рассрочки); 0 — нет. */
      bonus: number
      payment: CartMethod
      email: string
      /** Ключ этого заказа: с ним открывается его страница и счёт. */
      key: string
      invoice: string | null
      /** Ссылка на оплату картой на сайте (страница заказа → Halyk); null — платить не здесь. */
      pay: string | null
      courses: number[]
    }

/** Отпечаток данных формы: тот же ключ с другими данными — не повтор, а ошибка (409). */
function fingerprint(request: CartOrderRequest) {
  const { expected: _expected, page: _page, ...rest } = request
  return createHash('sha256').update(JSON.stringify(rest)).digest('hex')
}

/** Строка заказа с деньгами: сколько платить по ней, остаток, рассрочка (если выбрана). */
type PricedLine = {
  line: CartLine
  course: CartCourse
  seats: number
  mode: 'full' | 'booking'
  due: number
  rest: number
  installment: CrmDealLine['installment']
  /** Бонусы по строке (без рассрочки); 0 — нет. */
  bonus: number
  /** Скидка по промокоду по строке (за все места); 0 — нет. */
  discount: number
  listeners: CrmDealLine['listeners']
}

function priceLines(
  lines: CartLine[],
  request: CartOrderRequest,
  courses: Map<string, CartCourse>,
  booking: Parameters<typeof linePayment>[3],
): PricedLine[] {
  return lines.map((line, index) => {
    const item = request.items[index]
    const course = courses.get(line.slug)
    if (!item || !course) throw new Error('Строка заказа не совпала с корзиной')
    const paid = isPaidPath(line.path)
    const money = paid
      ? linePayment(line.price, item.seats, item.mode, booking)
      : { due: 0, rest: 0 }
    const plan =
      paid && request.payment === 'kaspi-credit' && line.installment && line.price
        ? installmentPlan(line.price, item.seats, line.installment, money.rest ? money.due : 0)
        : null
    return {
      line,
      course,
      seats: item.seats,
      mode: item.mode,
      due: money.due,
      rest: money.rest,
      installment: plan ? { months: plan.months, monthly: plan.monthly, total: plan.total } : null,
      bonus: lineBonus(line, item.seats, request.payment),
      discount: paid ? line.promoOff * item.seats : 0,
      listeners: item.listeners.map(({ name, phone, email }) => ({ name, phone, email })),
    }
  })
}

const totalBonus = (priced: PricedLine[]) => priced.reduce((sum, item) => sum + item.bonus, 0)
const totalDiscount = (priced: PricedLine[]) => priced.reduce((sum, item) => sum + item.discount, 0)

/** Какое согласие видел покупатель: есть за что платить — с офертой, заявка — только на данные. */
const consentOf = (priced: PricedLine[]) =>
  orderConsent(priced.some((item) => isPaidPath(item.line.path)))

const launchLabel = (line: CartLine) =>
  line.period
    ? [line.period, line.format].filter(Boolean).join(', ')
    : line.recorded
      ? 'курс в записи'
      : 'дата не назначена'

/** Снимок для сделки в Битрикс24. */
function toCrmDeal(
  request: CartOrderRequest,
  priced: PricedLine[],
  sums: ReturnType<typeof cartSums>,
  number: string,
  at: string,
  invoice: string | null,
  promo: string | null,
): CrmDeal {
  const discount = totalDiscount(priced)
  return {
    entity: 'deal',
    idempotencyKey: request.idempotencyKey,
    orderNumber: number,
    lines: priced.map((item) => {
      const launch = item.course.launches.find((l) => l.id === item.line.launchId)
      return {
        course: item.line.fullTitle,
        path: item.line.path,
        launch: item.line.period
          ? {
              code: launch?.code ?? null,
              period: item.line.period,
              format: item.line.format ?? '',
            }
          : null,
        seats: item.seats,
        price: item.line.price,
        mode: item.mode,
        due: item.due,
        rest: item.rest,
        installment: item.installment,
        bonus: item.bonus,
        listeners: item.listeners,
      }
    }),
    totalKzt: String(sums.total),
    totals: {
      payNow: sums.payNow,
      afterConfirm: sums.afterConfirm,
      rest: sums.rest,
      bonus: totalBonus(priced),
    },
    payment: { method: request.payment, label: PAYMENT_LABELS[request.payment] },
    cardOnline: cardOnline(),
    buyer: {
      type: request.buyer.type,
      name: request.buyer.name,
      phone: request.buyer.phone,
      email: request.buyer.email,
      company: request.buyer.company || null,
      bin: request.buyer.bin || null,
      address: request.buyer.address || null,
    },
    comment: request.comment || null,
    consent: { accepted: true, at, version: consentOf(priced).version },
    source: { button: 'Корзина: оформить заказ', page: request.page },
    invoiceUrl: invoice,
    ...(promo && discount ? { promo: { code: promo, discount } } : {}),
  }
}

/** Заказ, запись очереди Битрикс24 и подписки резерва — одной транзакцией. */
async function persist(
  payload: Payload,
  request: CartOrderRequest,
  priced: PricedLine[],
  sums: ReturnType<typeof cartSums>,
  hash: string,
  print: string,
  promo: { id: number; code: string } | null,
) {
  const discount = totalDiscount(priced)
  const applied = promo && discount > 0 ? promo : null
  const now = new Date()
  const number = makeOrderNumber(now, randomInt)
  const token = randomBytes(24).toString('base64url')
  // Счёт сразу — только на курсы «оплатить сейчас»; на остальные менеджер выставит после подтверждения.
  const access =
    request.payment === 'invoice' && sums.payNow > 0
      ? invoiceAccess(await loadRequisites(payload))
      : 'off'
  const invoice = access === 'off' ? null : invoiceUrl(number, token)
  const req = await createLocalReq({}, payload)
  const owner = await initTransaction(req)
  try {
    const created = await payload.create({
      collection: 'orders',
      data: {
        number,
        mode: siteMode(),
        items: priced.map((item) => {
          const launch = item.course.launches.find((l) => l.id === item.line.launchId)
          return {
            path: item.line.path,
            course: item.course.doc.id,
            launch: item.line.launchId ?? undefined,
            courseTitle: item.line.fullTitle,
            launchText: [launch?.code, launchLabel(item.line)].filter(Boolean).join(', '),
            launchSnapshot: item.line.period
              ? { code: launch?.code ?? null, period: item.line.period, format: item.line.format }
              : null,
            seats: item.seats,
            price: item.line.price ?? undefined,
            mode: isPaidPath(item.line.path) ? item.mode : undefined,
            due: item.due,
            rest: item.rest,
            installmentMonths: item.installment?.months,
            installmentMonthly: item.installment?.monthly,
            bonus: item.bonus || undefined,
            listeners: item.listeners,
          }
        }),
        payNow: sums.payNow,
        // Оплата картой на сайте — «Не оплачен», пока банк не подтвердит.
        paymentState:
          request.payment === 'card' && sums.payNow > 0 && cardOnline() ? 'new' : undefined,
        received: 0,
        leftToPay: sums.total,
        moneyState:
          sums.total <= 0
            ? 'none'
            : request.payment === 'card' && sums.payNow > 0 && cardOnline()
              ? 'card'
              : 'waiting',
        bonus: totalBonus(priced) || undefined,
        promoCode: applied?.code,
        promoDiscount: applied ? discount : undefined,
        afterConfirm: sums.afterConfirm,
        rest: sums.rest,
        total: sums.total,
        payment: request.payment,
        buyer: { ...request.buyer, email: request.buyer.email || undefined },
        comment: request.comment || undefined,
        page: request.page ?? undefined,
        consent: {
          accepted: true,
          at: now.toISOString(),
          ...consentOf(priced),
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
        snapshot: structuredClone(
          toCrmDeal(
            request,
            priced,
            sums,
            number,
            now.toISOString(),
            invoice,
            applied?.code ?? null,
          ),
        ),
      },
      req,
      ...options,
    })
    // Промокод: +1 оформленный заказ (лимит использований считается по этому числу).
    if (applied) {
      const current = await payload.findByID({
        collection: 'promo-codes',
        id: applied.id,
        req,
        ...options,
      })
      await payload.update({
        collection: 'promo-codes',
        id: applied.id,
        data: { uses: (current.uses ?? 0) + 1 },
        req,
        ...options,
      })
    }
    // Резерв: когда откроется запись, сайт напишет покупателю и поставит дело в сделке.
    for (const item of priced) {
      if (item.line.path !== 'reserve' || !request.buyer.email) continue
      const waiting = await payload.count({
        collection: 'course-subscriptions',
        where: {
          and: [
            { course: { equals: item.course.doc.id } },
            { email: { equals: request.buyer.email } },
            { status: { equals: 'waiting' } },
          ],
        },
        req,
        overrideAccess: true,
      })
      if (waiting.totalDocs) continue
      await payload.create({
        collection: 'course-subscriptions',
        data: {
          status: 'waiting',
          course: item.course.doc.id,
          launch: item.line.launchId ?? undefined,
          order: created.id,
          email: request.buyer.email,
          name: request.buyer.name,
          phone: request.buyer.phone,
        },
        req,
        ...options,
      })
    }
    if (owner) await commitTransaction(req)
    return { order: created, invoice: access === 'off' ? null : token, key: token }
  } catch (error) {
    if (owner) await killTransaction(req)
    throw error
  }
}

/**
 * Оформление заказа из корзины: строки заново из базы (курс сняли, запуск прошёл — «changed»,
 * браузер пересчитает корзину), проверка формы, повтор по ключу, лимит частоты, сверка сумм,
 * сохранение заказа с очередью сделки и подписками резерва. Цены — только из базы.
 */
export async function submitCart(
  payload: Payload,
  raw: unknown,
  hash: string,
): Promise<CartOrderResult> {
  const head = readCartHead(raw)
  if (!head.ok) return { status: 'invalid', errors: head.errors }
  const [quote, settings] = await Promise.all([
    quoteCart(payload, head.entries, (raw as { promo?: unknown } | null)?.promo),
    loadPaymentSettings(payload),
  ])
  if (quote.changes.length || quote.lines.length !== head.entries.length)
    return { status: 'changed' }
  const checked = validateCartOrder(raw, quote.lines.map(lineInfo))
  if (!checked.ok) return { status: 'invalid', errors: checked.errors }
  const request = checked.value
  const print = fingerprint(request)
  const courses = quote.lines.flatMap((line) => {
    const id = quote.courses.get(line.slug)?.doc.id
    return id ? [id] : []
  })

  const { docs: same } = await payload.find({
    collection: 'orders',
    where: { idempotencyKey: { equals: request.idempotencyKey } },
    limit: 1,
    ...options,
  })
  const existing = same[0]
  if (existing) {
    if (existing.fingerprint !== print) return { status: 'key_conflict' }
    const access =
      request.payment === 'invoice' && (existing.payNow ?? 0) > 0
        ? invoiceAccess(await loadRequisites(payload))
        : 'off'
    return {
      status: 'created',
      repeated: true,
      number: existing.number,
      idempotencyKey: request.idempotencyKey,
      payNow: existing.payNow ?? 0,
      total: existing.total,
      bonus: existing.bonus ?? 0,
      // На странице оплаты карту могли сменить на счёт в Kaspi — показываем то, что в заказе.
      payment: existing.payment,
      email: existing.buyer.email ?? '',
      key: existing.invoiceToken ?? '',
      invoice: access === 'off' ? null : (existing.invoiceToken ?? null),
      pay:
        (existing.received ?? 0) > 0 || existing.closedAt
          ? null
          : payLink(existing.payment, existing.payNow ?? 0, existing.number, existing.invoiceToken),
      courses,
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

  // Организации — цена без наценки вместо бонусов (решение 08.12, день 5).
  const lines = quote.lines.map((line) => forBuyer(line, request.buyer.type))
  const sums = cartSums(
    lines.map((line, index) => ({
      path: line.path,
      price: line.price,
      seats: request.items[index]?.seats ?? 1,
      mode: request.items[index]?.mode ?? 'full',
    })),
    settings.booking,
  )
  if (sums.payNow !== request.expected.payNow || sums.total !== request.expected.total)
    return { status: 'price_changed', payNow: sums.payNow, total: sums.total }

  const priced = priceLines(lines, request, quote.courses, settings.booking)
  const promo =
    quote.promoId && quote.promo?.ok ? { id: quote.promoId, code: quote.promo.code } : null
  const saved = await persist(payload, request, priced, sums, hash, print, promo)
  await markDraftsOrdered(payload, {
    token: (raw as { draft?: unknown } | null)?.draft,
    phone: request.buyer.phone,
    orderId: saved.order.id,
  })
  for (const id of courses) await countCourseEvent(payload, id, 'order')
  const pay = payLink(request.payment, sums.payNow, saved.order.number, saved.key)
  // Платит картой прямо сейчас — в Telegram придёт сама оплата, а не оплатит за час — напоминание.
  if (!pay) await notifyOrder(payload, saved.order)
  return {
    status: 'created',
    repeated: false,
    number: saved.order.number,
    idempotencyKey: request.idempotencyKey,
    payNow: sums.payNow,
    total: sums.total,
    bonus: totalBonus(priced),
    payment: request.payment,
    email: request.buyer.email,
    key: saved.key,
    invoice: saved.invoice,
    pay,
    courses,
  }
}
