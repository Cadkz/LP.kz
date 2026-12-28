import { randomInt } from 'node:crypto'
import type { Payload, Where } from 'payload'
import { abandonedLead, draftDue, greetingName, readDraft } from '@/domain/abandonedCart.mjs'
import { cartSums, normalizeCart } from '@/domain/cart.mjs'
import {
  clientLaunch,
  clientLetter,
  coursesTitle,
  type LetterBlock,
} from '@/domain/clientLetter.mjs'
import { makeRequestNumber } from '@/domain/courseRequest.mjs'
import type { Order } from '../../../payload-types'
import { quoteCart } from '../cart'
import { siteMode } from '../courseRequest'
import { passToCrm } from '../crm/pass'
import { formatKzt } from '../format'
import { payUrl } from '../halyk'
import { mailConfigured, sendMail } from '../mail'
import { siteUrl } from '../seo'
import { notifyAbandoned, notifyUnpaid } from '../telegram/notify'

const options = { overrideAccess: true, depth: 0 } as const

/** Ссылка «продолжить оформление»: корзина восстанавливается по ключу черновика. */
export const restoreUrl = (token: string) => `${siteUrl()}/cart?restore=${token}`

/**
 * Сохраняет черновик корзины (вписан телефон, заказа ещё нет). Каждая правка сдвигает отсчёт часа.
 * Корзина, по которой уже оформлен заказ или ушло напоминание, второй раз не напоминается.
 */
export async function saveDraft(payload: Payload, raw: unknown, clientHash: string) {
  const draft = readDraft(raw)
  if (!draft) return 'invalid' as const
  const input = raw as { items?: unknown; page?: unknown }
  const entries = normalizeCart(input.items)
  if (!entries.length) return 'invalid' as const
  const quote = await quoteCart(payload, entries, draft.promo)
  const seats = new Map(entries.map((entry) => [`${entry.course}:${entry.launch ?? 0}`, entry]))
  const sums = cartSums(
    quote.lines.map((line) => ({
      path: line.path,
      price: line.price,
      seats: seats.get(line.key)?.seats ?? 1,
      mode: 'full' as const,
    })),
  )
  const data = {
    phone: draft.phone,
    name: draft.name || undefined,
    email: draft.email || undefined,
    buyerType: draft.buyerType as 'person' | 'company',
    promo: quote.promo?.ok ? quote.promo.code : undefined,
    courses: quote.lines.map((line) => line.title).join('; ') || undefined,
    total: sums.total || undefined,
    entries: entries.map(({ course, launch, seats: count, mode }) => ({
      course,
      launch,
      seats: count,
      mode,
    })),
    page: typeof input.page === 'string' ? input.page.slice(0, 200) : undefined,
    clientHash: clientHash || undefined,
  }
  const { docs } = await payload.find({
    collection: 'cart-drafts',
    where: { token: { equals: draft.token } },
    limit: 1,
    ...options,
  })
  const found = docs[0]
  if (found) {
    if (found.state === 'ordered') return 'saved' as const
    await payload.update({ collection: 'cart-drafts', id: found.id, data, ...options })
    return 'saved' as const
  }
  await payload.create({
    collection: 'cart-drafts',
    data: { ...data, token: draft.token, state: 'open', mode: siteMode() },
    ...options,
  })
  return 'saved' as const
}

/** Корзина по ссылке «продолжить оформление»: курсы, контакты, промокод. Оформлена — null. */
export async function restoreDraft(payload: Payload, token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return null
  const { docs } = await payload.find({
    collection: 'cart-drafts',
    where: { token: { equals: token.toLowerCase() } },
    limit: 1,
    ...options,
  })
  const found = docs[0]
  if (!found || found.state === 'ordered') return null
  return {
    items: normalizeCart(found.entries),
    buyer: { name: found.name ?? '', phone: found.phone, email: found.email ?? '' },
    promo: found.promo ?? '',
  }
}

/** Заказ оформлен: черновики этой корзины и этого телефона больше не напоминаем. */
export async function markDraftsOrdered(
  payload: Payload,
  input: { token: unknown; phone: string; orderId: number },
) {
  const or: Where[] = [{ phone: { equals: input.phone } }]
  if (typeof input.token === 'string' && /^[0-9a-f-]{36}$/i.test(input.token))
    or.push({ token: { equals: input.token.toLowerCase() } })
  try {
    await payload.update({
      collection: 'cart-drafts',
      where: { and: [{ or }, { state: { not_equals: 'ordered' } }] },
      data: { state: 'ordered', order: input.orderId },
      ...options,
    })
  } catch (error) {
    console.error('Не удалось отметить корзину оформленной', error)
  }
}

function abandonedLetter(name: string, courses: string, link: string) {
  const first = greetingName(name)
  const titles = courses.split('; ')
  return clientLetter([
    { kind: 'title', text: first ? `${first}, продолжим запись?` : 'Продолжим запись?' },
    {
      kind: 'text',
      text: `Вы начали записываться на ${titles.length > 1 ? 'курсы' : 'курс'}, но не закончили. Мы всё сохранили: ${titles.join('; ')}.`,
    },
    { kind: 'button', label: 'Продолжить запись', url: link },
    {
      kind: 'small',
      lines: [
        'Что-то непонятно или удобнее записаться по телефону — просто ответьте на это письмо, менеджер поможет.',
      ],
    },
  ])
}

/**
 * Брошенные корзины (планировщик): открытые черновики старше `minutes` минут (но не старше суток)
 * — письмо клиенту и лид менеджеру. Черновик сначала забираем условным обновлением, чтобы два
 * запуска планировщика не написали дважды.
 */
export async function remindDrafts(payload: Payload, now: Date, minutes: number) {
  const before = new Date(now.getTime() - minutes * 60_000).toISOString()
  const { docs } = await payload.find({
    collection: 'cart-drafts',
    where: {
      and: [
        { state: { equals: 'open' } },
        { mode: { equals: siteMode() } },
        { updatedAt: { less_than_equal: before } },
      ],
    },
    sort: 'updatedAt',
    limit: 20,
    ...options,
  })
  let reminded = 0
  for (const doc of docs) {
    if (!draftDue({ state: doc.state, updatedAt: doc.updatedAt }, now, minutes)) continue
    const claimed = await payload.update({
      collection: 'cart-drafts',
      where: { and: [{ id: { equals: doc.id } }, { state: { equals: 'open' } }] },
      data: { state: 'reminded', remindedAt: now.toISOString() },
      ...options,
    })
    if (!claimed.docs.length) continue
    // Тот же телефон за сутки уже получил напоминание (другой браузер, вторая корзина) — второе не шлём.
    const twin = await payload.count({
      collection: 'cart-drafts',
      where: {
        and: [
          { phone: { equals: doc.phone } },
          { id: { not_equals: doc.id } },
          { remindedAt: { greater_than: new Date(now.getTime() - 24 * 3600_000).toISOString() } },
        ],
      },
      overrideAccess: true,
    })
    if (twin.totalDocs) {
      await payload.update({
        collection: 'cart-drafts',
        id: doc.id,
        data: { mail: 'none' },
        ...options,
      })
      continue
    }
    reminded += 1
    const link = restoreUrl(doc.token)
    const courses = doc.courses || 'курс'
    let mail: 'sent' | 'failed' | 'none' | 'off' = doc.email ? 'off' : 'none'
    if (doc.email && mailConfigured()) {
      const sent = await sendMail({
        to: [doc.email],
        subject: 'Ваша запись на курс не закончена — продолжить?',
        ...abandonedLetter(doc.name ?? '', courses, link),
      })
      mail = sent.ok ? 'sent' : 'failed'
    }
    const key = `draft:${doc.token}`
    const lead = abandonedLead({
      key,
      number: makeRequestNumber(now, randomInt),
      name: doc.name ?? '',
      phone: doc.phone,
      email: doc.email ?? '',
      company: doc.buyerType === 'company',
      courses: courses.split('; '),
      total: doc.total ?? 0,
      restoreUrl: link,
      at: now.toISOString(),
      page: doc.page ?? null,
    })
    try {
      const exists = await payload.count({
        collection: 'crm-deliveries',
        where: { idempotencyKey: { equals: key } },
        overrideAccess: true,
      })
      if (!exists.totalDocs)
        await payload.create({
          collection: 'crm-deliveries',
          data: { idempotencyKey: key, state: 'pending', attempts: 0, snapshot: { ...lead } },
          ...options,
        })
      await passToCrm(payload, key)
    } catch (error) {
      console.error('Брошенная корзина: лид не поставлен в очередь', error)
    }
    await payload.update({ collection: 'cart-drafts', id: doc.id, data: { mail }, ...options })
    await notifyAbandoned(payload, doc, { mailed: mail === 'sent', restoreUrl: link })
  }
  return reminded
}

/** Письмо «заказ ждёт оплаты» со ссылкой на оплату; не ушло (нет почты, сбой) — false. */
async function unpaidLetter(order: Order) {
  if (!order.buyer.email || !order.invoiceToken || !mailConfigured()) return false
  const items = order.items ?? []
  const result = await sendMail({
    to: [order.buyer.email],
    subject: `Осталось оплатить: ${coursesTitle(items.map((item) => item.courseTitle))}`,
    ...clientLetter([
      { kind: 'title', text: 'Осталось оплатить курс' },
      {
        kind: 'text',
        text: 'Вы записывались на курс, но оплата не прошла или не была завершена. Место закрепим сразу после неё.',
      },
      ...items.map(
        (item): LetterBlock => ({
          kind: 'facts',
          title: item.courseTitle,
          rows: [['Когда', clientLaunch(item.launchText)]],
        }),
      ),
      {
        kind: 'button',
        label: `Оплатить ${formatKzt(order.payNow ?? 0)}`,
        url: payUrl(order.number, order.invoiceToken),
      },
      {
        kind: 'text',
        text:
          order.buyer.type === 'person'
            ? 'Оплата картой — на странице Halyk Bank. Удобнее через Kaspi — откройте ту же ссылку и нажмите «Получить счёт в Kaspi.kz».'
            : 'Оплата картой — на странице Halyk Bank. Удобнее по счёту — ответьте на это письмо, менеджер поможет.',
      },
      { kind: 'small', lines: [`Номер заказа: ${order.number}.`] },
    ]),
  })
  return result.ok
}

/**
 * Заказ оформлен картой, но не оплачен: через `minutes` минут (не позже суток) — письмо со ссылкой
 * на оплату. Один раз на заказ (отметка «Напомнили об оплате»).
 */
export async function remindUnpaid(payload: Payload, now: Date, minutes: number) {
  const before = new Date(now.getTime() - minutes * 60_000).toISOString()
  const after = new Date(now.getTime() - 24 * 3600_000).toISOString()
  const { docs } = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { payment: { equals: 'card' } },
        { paymentState: { in: ['new', 'failed'] } },
        // Уже отметил менеджер или заказ закрыли — не просим платить картой.
        { moneyState: { equals: 'card' } },
        { payNow: { greater_than: 0 } },
        { mode: { equals: siteMode() } },
        { payReminderAt: { exists: false } },
        { createdAt: { less_than_equal: before } },
        { createdAt: { greater_than: after } },
      ],
    },
    limit: 20,
    ...options,
  })
  let sent = 0
  for (const order of docs) {
    const claimed = await payload.update({
      collection: 'orders',
      where: { and: [{ id: { equals: order.id } }, { payReminderAt: { exists: false } }] },
      data: { payReminderAt: now.toISOString() },
      ...options,
    })
    if (!claimed.docs.length) continue
    const mailed = await unpaidLetter(order)
    if (mailed) sent += 1
    await notifyUnpaid(payload, order, {
      mailed,
      payUrl: order.invoiceToken ? payUrl(order.number, order.invoiceToken) : null,
    })
  }
  return sent
}
