import { randomBytes } from 'node:crypto'
import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
  type PayloadRequest,
} from 'payload'
import {
  createEpayClient,
  EpayError,
  epayConfig,
  epayPhone,
  makeInvoiceId,
  NOT_STARTED,
  paymentDescription,
  readPaymentStatus,
  sameSecret,
} from '@/domain/halykEpay.mjs'
import type { CrmPayment } from '@/domain/integrations'
import { cardDue } from '@/domain/orderMoney.mjs'
import type { Order, Payment } from '../../payload-types'
import { passToCrm } from './crm/pass'
import { recordCardRefund } from './orderMoney/cardRefund'
import { lockOrder, withOrder } from './orderMoney/lock'
import { saveMoney } from './orderMoney/recalc'
import { sendPaidMail } from './paidMail'
import { groupGone } from './sales/lessons'
import { syncPlaces } from './sales/places'
import { siteUrl } from './seo'
import { notifyMismatch, notifyOverpaid, notifyPaid } from './telegram/notify'

const options = { overrideAccess: true, depth: 0 } as const

/** Попыток оплаты на один заказ — с запасом; больше — что-то не так, пусть звонит менеджер. */
const MAX_ATTEMPTS = 30
/** Незавершённые попытки моложе стольких минут перед новой проверяем в банке: вдруг уже оплачено. */
const RECENT_MS = 3 * 60 * 60 * 1000

/** Клиент попросил счёт в Kaspi, но успел заплатить картой на открытой раньше странице банка. */
const KASPI_NOT_NEEDED =
  'Клиент просил счёт в Kaspi.kz — теперь он не нужен: не выставляйте, а если выставили — отмените.'

/** Настройки оплаты картой; null — выключена. */
export const halykConfig = () => epayConfig(process.env)

export function halykClient() {
  const config = halykConfig()
  return config ? createEpayClient(config, globalThis.fetch) : null
}

/** Адрес страницы оплаты заказа: номер и ключ ссылки (тот же, что у счёта — не угадать). */
export const payPath = (number: string, key: string) =>
  `/pay/${encodeURIComponent(number)}?${new URLSearchParams({ key })}`

export const payUrl = (number: string, key: string) => `${siteUrl()}${payPath(number, key)}`

/** Сколько по заказу можно заплатить картой сейчас: первый платёж или остаток после брони; 0 — нельзя. */
export const dueByCard = (order: Order) =>
  cardDue({ ...order, company: order.buyer.type === 'company' })

/** Заказ по номеру и ключу ссылки; чужой ключ — как будто заказа нет. */
export async function orderByKey(payload: Payload, number: string, key: string) {
  const { docs } = await payload.find({
    collection: 'orders',
    where: { number: { equals: number } },
    limit: 1,
    ...options,
  })
  const order = docs[0]
  return order && sameSecret(order.invoiceToken ?? '', key) ? order : null
}

/** Объект для halyk.pay в браузере: всё, кроме ключей магазина (у браузера — только токен платежа). */
export type HalykPayment = {
  invoiceId: string
  backLink: string
  failureBackLink: string
  postLink: string
  failurePostLink: string
  language: 'rus'
  description: string
  terminal: string
  amount: number
  currency: 'KZT'
  email?: string
  phone?: string
  auth: Record<string, unknown>
}

export type StartResult =
  | { status: 'ready'; script: string; payment: HalykPayment; test: boolean }
  | { status: 'paid' }
  | { status: 'not_found' }
  | { status: 'not_payable' }
  | { status: 'checking' }
  | { status: 'off' }
  | { status: 'too_many' }
  | { status: 'bank_error' }
  /** Банк отказал до страницы оплаты: повтор не поможет, предлагаем другой способ. */
  | { status: 'bank_refused' }

/**
 * Новая попытка оплаты: проверяем в банке недавние незавершённые (вдруг человек уже заплатил и
 * нажал ещё раз), создаём запись со своим номером и секретом, берём у банка токен на этот платёж.
 * Сумма — только из заказа: при оформлении её посчитал сервер, после брони это весь остаток.
 */
export async function startPayment(
  payload: Payload,
  number: string,
  key: string,
): Promise<StartResult> {
  const order = await orderByKey(payload, number, key)
  if (!order) return { status: 'not_found' }
  if (order.moneyState === 'paid') return { status: 'paid' }
  const amount = dueByCard(order)
  // Группу отменили — денег за неё не берём: менеджер предложит другую или вернёт оплату (№ 40).
  if (!amount || (await groupGone(payload, order))) return { status: 'not_payable' }
  const client = halykClient()
  const config = halykConfig()
  if (!client || !config) return { status: 'off' }

  const { docs: earlier, totalDocs } = await payload.find({
    collection: 'payments',
    where: { order: { equals: order.id } },
    sort: '-createdAt',
    limit: 3,
    ...options,
  })
  for (const attempt of earlier) {
    // Банк назвал другую сумму: пока менеджер не разобрался, второй раз денег не берём.
    if (attempt.state === 'mismatch') return { status: 'checking' }
    if (attempt.state !== 'new') continue
    if (Date.now() - new Date(attempt.createdAt).getTime() > RECENT_MS) continue
    const state = await confirmPayment(payload, attempt).catch(() => null)
    if (state === 'paid') return { status: 'paid' }
    if (state === 'mismatch') return { status: 'checking' }
  }
  if (totalDocs >= MAX_ATTEMPTS) return { status: 'too_many' }

  const secretHash = randomBytes(24).toString('hex')
  let attempt: Payment | null = null
  for (let i = 0; i < 3 && !attempt; i++) {
    try {
      attempt = await payload.create({
        collection: 'payments',
        data: {
          invoiceId: makeInvoiceId(new Date()),
          orderNumber: order.number,
          order: order.id,
          amount,
          state: 'new',
          env: config.mode,
          secretHash,
        },
        ...options,
      })
    } catch (error) {
      // Совпал номер платежа (уникальный) — пробуем другой.
      if (i === 2) throw error
    }
  }
  if (!attempt) return { status: 'bank_error' }

  const base = siteUrl()
  const back = `${base}${payPath(order.number, key)}`
  const postLink = `${base}/api/pay/halyk`
  try {
    const auth = await client.paymentToken({
      invoiceId: attempt.invoiceId,
      amount,
      secretHash,
      postLink,
      failurePostLink: postLink,
    })
    return {
      status: 'ready',
      script: client.script,
      test: config.mode === 'test',
      payment: {
        invoiceId: attempt.invoiceId,
        backLink: `${back}&back=ok`,
        failureBackLink: `${back}&back=fail`,
        postLink,
        failurePostLink: postLink,
        language: 'rus',
        description: paymentDescription(order.number),
        terminal: config.terminalId,
        amount,
        currency: 'KZT',
        email: order.buyer.email || undefined,
        phone: epayPhone(order.buyer.phone),
        auth,
      },
    }
  } catch (error) {
    console.error(
      'Halyk ePay: токен на платёж не получен',
      error instanceof Error ? error.message : error,
    )
    const refused = error instanceof EpayError && error.refused
    await payload.update({
      collection: 'payments',
      id: attempt.id,
      data: {
        state: 'failed',
        ...(refused ? { bankStatus: NOT_STARTED } : {}),
        reason: error instanceof EpayError ? error.message : 'Нет связи с банком',
      },
      ...options,
    })
    return { status: refused ? 'bank_refused' : 'bank_error' }
  }
}

type BankState = ReturnType<typeof readPaymentStatus>

/**
 * Спросить банк о платеже (сервер — сервер) и записать итог. Заблокированную сумму (двухстадийный
 * терминал) подтверждаем списанием и спрашиваем ещё раз. Возвращает состояние попытки.
 */
export async function confirmPayment(payload: Payload, attempt: Payment) {
  const client = halykClient()
  const config = halykConfig()
  if (!client || !config || config.mode !== attempt.env) return attempt.state
  const expected = { amount: attempt.amount, terminalId: client.terminalId }
  let result: BankState = readPaymentStatus(await client.status(attempt.invoiceId), expected)
  if (result.state === 'hold' && result.transactionId) {
    try {
      await client.charge(result.transactionId)
      result = readPaymentStatus(await client.status(attempt.invoiceId), expected)
    } catch (error) {
      console.error(
        'Halyk ePay: списание не подтверждено',
        error instanceof Error ? error.message : error,
      )
    }
  }
  return applyBankState(payload, attempt, result)
}

/** Записать ответ банка в попытку, при оплате — в заказ, очередь Битрикс24 и письмо. */
async function applyBankState(payload: Payload, attempt: Payment, result: BankState) {
  const details = {
    bankStatus: result.bank,
    transactionId: result.transactionId ?? attempt.transactionId ?? undefined,
    cardMask: result.cardMask ?? attempt.cardMask ?? undefined,
    reference: result.reference ?? attempt.reference ?? undefined,
    approvalCode: result.approvalCode ?? attempt.approvalCode ?? undefined,
    reason: result.reason ?? attempt.reason ?? undefined,
    checkedAt: new Date().toISOString(),
  }
  // Возврат: сумму и место в заказе записывает recordCardRefund. Платёж вернули, а об оплате мы узнать не
  // успели — сначала оплата, иначе возвращать было бы нечего.
  if (result.state === 'refunded' && attempt.state !== 'refunded') {
    const total = result.refunded ?? attempt.amount
    const whole = total >= attempt.amount
    // Вернули всё, а об оплате сайт не знал: в заказе менять нечего, письма «Вы записаны» не нужно.
    const unknown = attempt.state !== 'paid'
    if (unknown && !whole) await markPaid(payload, attempt, details)
    else
      await payload.update({
        collection: 'payments',
        id: attempt.id,
        data: { ...details, ...(unknown ? { state: 'refunded' as const } : {}) },
        ...options,
      })
    if (!unknown || !whole) await recordCardRefund(payload, attempt.id, total, null)
    return whole ? ('refunded' as const) : ('paid' as const)
  }
  // pending и hold (списание не подтвердилось) — ждём; оплаченное не откатываем ничем, кроме возврата.
  const next: Payment['state'] =
    result.state === 'pending' || result.state === 'hold'
      ? attempt.state
      : attempt.state === 'paid' || attempt.state === 'refunded'
        ? attempt.state
        : result.state
  if (next === 'paid' && attempt.state !== 'paid') return markPaid(payload, attempt, details)
  if (next === 'mismatch' && attempt.state !== 'mismatch')
    return markMismatch(payload, attempt, details)
  await payload.update({
    collection: 'payments',
    id: attempt.id,
    data: { ...details, state: next },
    ...options,
  })
  return next
}

const orderId = (attempt: Payment) =>
  (attempt.order && typeof attempt.order === 'object' ? attempt.order.id : attempt.order) ?? null

/** Сколько по карте сейчас у центра: все платежи, которые подтвердил банк, без возвращённого. */
async function paidByCard(payload: Payload, id: number, req: PayloadRequest) {
  const { docs } = await payload.find({
    collection: 'payments',
    where: { and: [{ order: { equals: id } }, { state: { equals: 'paid' } }] },
    pagination: false,
    req,
    ...options,
  })
  return docs.reduce((sum, item) => sum + item.amount - (item.refundedAmount ?? 0), 0)
}

type Details = Partial<Payment>

/**
 * «Оплачено»: попытка, заказ и запись очереди Битрикс24 — одной транзакцией. Попытку забираем
 * условным обновлением (состояние ещё не «оплачено»): уведомление банка и возврат клиента
 * могут прийти одновременно — отметка и письмо будут один раз.
 */
async function markPaid(payload: Payload, attempt: Payment, details: Details) {
  const now = new Date().toISOString()
  const req = await createLocalReq({}, payload)
  const owner = await initTransaction(req)
  let order: Order | null = null
  let crmKey = ''
  let first = true
  try {
    // Замок на заказе: менеджер в эту же секунду может отмечать оплату по нему вручную.
    const ownerId = orderId(attempt)
    if (ownerId) await lockOrder(payload, req, ownerId)
    const claimed = await payload.update({
      collection: 'payments',
      where: { and: [{ id: { equals: attempt.id } }, { state: { not_equals: 'paid' } }] },
      data: { ...details, state: 'paid', paidAt: now },
      req,
      ...options,
    })
    if (claimed.docs.length && ownerId) {
      const found = await payload.findByID({
        collection: 'orders',
        id: ownerId,
        req,
        ...options,
      })
      first = (found.received ?? 0) === 0
      // Деньги пришли по закрытому заказу (страница банка была открыта) — заказ снова в работе.
      const patch = {
        paymentState: 'paid' as const,
        paidAmount: await paidByCard(payload, ownerId, req),
        paidAt: now,
        ...(found.closedAt ? { closedAt: null, closedBy: null, closeReason: null } : {}),
      }
      order = (await saveMoney(payload, found, patch, req)).order
      crmKey = `${order.idempotencyKey}:paid:${attempt.invoiceId}`
      const snapshot: CrmPayment = {
        entity: 'payment',
        idempotencyKey: crmKey,
        dealKey: order.idempotencyKey,
        orderNumber: order.number,
        state: 'paid',
        amount: attempt.amount,
        invoiceId: attempt.invoiceId,
        cardMask: details.cardMask ?? null,
        reference: details.reference ?? null,
        at: now,
        test: attempt.env === 'test',
        note: first && found.kaspiAskedAt ? KASPI_NOT_NEEDED : null,
        first,
        left: order.leftToPay ?? 0,
      }
      await payload.create({
        collection: 'crm-deliveries',
        data: {
          idempotencyKey: crmKey,
          payment: attempt.id,
          state: 'pending',
          attempts: 0,
          snapshot: structuredClone(snapshot),
        },
        req,
        ...options,
      })
    }
    if (owner) await commitTransaction(req)
  } catch (error) {
    if (owner) await killTransaction(req)
    throw error
  }
  if (order && crmKey) {
    await notifyPaid(payload, order, attempt.invoiceId, { amount: attempt.amount, first })
    if ((order.received ?? 0) > order.total) await notifyOverpaid(payload, order, attempt.invoiceId)
    await passToCrm(payload, crmKey)
    await syncPlaces(payload, order.id)
    await sendPaidMail(payload, order, {
      amount: attempt.amount,
      card: { mask: details.cardMask ?? null, test: attempt.env === 'test' },
    })
  }
  return 'paid' as const
}

/** Банк сообщил об оплате, но сумма или терминал не совпали: заказ «проверить», менеджеру — дело. */
async function markMismatch(payload: Payload, attempt: Payment, details: Details) {
  await payload.update({
    collection: 'payments',
    id: attempt.id,
    data: { ...details, state: 'mismatch' },
    ...options,
  })
  const ownerId = orderId(attempt)
  if (!ownerId) return 'mismatch' as const
  const order = await withOrder(payload, ownerId, async (found, req) =>
    found.paymentState === 'paid'
      ? found
      : (await saveMoney(payload, found, { paymentState: 'mismatch' }, req)).order,
  )
  if (!order) return 'mismatch' as const
  const crmKey = `${order.idempotencyKey}:mismatch:${attempt.invoiceId}`
  const exists = await payload.count({
    collection: 'crm-deliveries',
    where: { idempotencyKey: { equals: crmKey } },
    overrideAccess: true,
  })
  if (!exists.totalDocs) {
    const snapshot: CrmPayment = {
      entity: 'payment',
      idempotencyKey: crmKey,
      dealKey: order.idempotencyKey,
      orderNumber: order.number,
      state: 'mismatch',
      amount: attempt.amount,
      invoiceId: attempt.invoiceId,
      cardMask: details.cardMask ?? null,
      reference: details.reference ?? null,
      at: new Date().toISOString(),
      test: attempt.env === 'test',
      note: details.reason ?? null,
    }
    await payload.create({
      collection: 'crm-deliveries',
      data: {
        idempotencyKey: crmKey,
        payment: attempt.id,
        state: 'pending',
        attempts: 0,
        snapshot: structuredClone(snapshot),
      },
      ...options,
    })
    await notifyMismatch(payload, order, attempt.amount, attempt.invoiceId)
    await passToCrm(payload, crmKey)
  }
  return 'mismatch' as const
}

/** Поля уведомления банка, которые стоит сохранить (без геоданных и IP плательщика). */
function noticeOf(body: Record<string, unknown>) {
  const pick = (name: string) => (body[name] === undefined ? undefined : String(body[name]))
  return {
    at: new Date().toISOString(),
    code: pick('code'),
    reason: pick('reason'),
    reasonCode: pick('reasonCode'),
    cardMask: pick('cardMask'),
    dateTime: pick('dateTime'),
    amount: pick('amount'),
  }
}

export type NoticeResult = 'ok' | 'unknown' | 'forbidden' | 'error'

/**
 * Уведомление банка (postLink / failurePostLink). Секрет платежа должен совпасть с тем, что сервер
 * отдал банку при получении токена. Само уведомление ничего не решает: по нему сервер сам
 * спрашивает банк о статусе платежа — «оплачено» ставит только этот ответ.
 */
export async function handleNotice(
  payload: Payload,
  body: Record<string, unknown>,
): Promise<NoticeResult> {
  const invoiceId = String(body.invoiceId ?? body.invoiceID ?? '')
  if (!/^\d{6,15}$/.test(invoiceId)) return 'unknown'
  const { docs } = await payload.find({
    collection: 'payments',
    where: { invoiceId: { equals: invoiceId } },
    limit: 1,
    ...options,
  })
  const attempt = docs[0]
  if (!attempt) return 'unknown'
  if (!sameSecret(attempt.secretHash, String(body.secret_hash ?? ''))) return 'forbidden'
  const notices = Array.isArray(attempt.notices) ? attempt.notices.slice(-4) : []
  const saved = await payload.update({
    collection: 'payments',
    id: attempt.id,
    data: { notices: [...notices, noticeOf(body)] },
    ...options,
  })
  try {
    await confirmPayment(payload, saved)
    return 'ok'
  } catch (error) {
    console.error(
      'Halyk ePay: проверка статуса после уведомления',
      error instanceof Error ? error.message : error,
    )
    return 'error'
  }
}

/**
 * Возврат покупателя со страницы банка: тоже только повод спросить банк. Проверяем последнюю
 * незавершённую попытку заказа. Ошибки связи — не страшно: придёт уведомление банка.
 */
export async function checkOrderPayment(payload: Payload, order: Order) {
  if (order.moneyState === 'paid') return 'paid' as const
  const { docs } = await payload.find({
    collection: 'payments',
    // «Сумма не совпала» тоже перепроверяем: банк мог ответить неполно, или правило сверки поправили.
    where: { and: [{ order: { equals: order.id } }, { state: { in: ['new', 'mismatch'] } }] },
    sort: '-createdAt',
    limit: 1,
    ...options,
  })
  const attempt = docs[0]
  if (!attempt) return null
  try {
    return await confirmPayment(payload, attempt)
  } catch (error) {
    console.error(
      'Halyk ePay: проверка статуса при возврате',
      error instanceof Error ? error.message : error,
    )
    return attempt.state
  }
}

/**
 * Не заплатил ли клиент картой прямо сейчас — перед отметкой менеджера о другой оплате: в банке
 * проверяются все незавершённые попытки. «unknown» — банк не ответил про недавнюю, отмечать рано.
 */
export async function askBankNow(payload: Payload, order: Order) {
  const { docs } = await payload.find({
    collection: 'payments',
    where: { and: [{ order: { equals: order.id } }, { state: { in: ['new', 'mismatch'] } }] },
    sort: '-createdAt',
    limit: MAX_ATTEMPTS,
    ...options,
  })
  let unknown = false
  for (const attempt of docs) {
    try {
      if ((await confirmPayment(payload, attempt)) === 'paid') return 'paid' as const
    } catch {
      // Страница банка живёт недолго: старую попытку клиент уже не оплатит, ждать банк незачем.
      if (Date.now() - new Date(attempt.createdAt).getTime() < RECENT_MS) unknown = true
    }
  }
  return unknown ? ('unknown' as const) : ('unpaid' as const)
}

/** Последняя попытка оплаты заказа — что показать на странице заказа. */
export async function lastPayment(
  payload: Payload,
  orderIdValue: number,
  state?: Payment['state'],
) {
  const { docs } = await payload.find({
    collection: 'payments',
    where: {
      and: [{ order: { equals: orderIdValue } }, ...(state ? [{ state: { equals: state } }] : [])],
    },
    sort: '-createdAt',
    limit: 1,
    ...options,
  })
  return docs[0] ?? null
}
