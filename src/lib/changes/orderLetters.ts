import type { Payload } from 'payload'
import { normalizeEmail } from '@/domain/cabinet.mjs'
import { refundLetter, transferLetter } from '@/domain/changeLetter.mjs'
import { METHOD_LABELS, placeHeld } from '@/domain/orderMoney.mjs'
import { isLive } from '@/domain/orderPlaces.mjs'
import type { ClientNotice, Order, OrderPayment } from '../../../payload-types'
import { formatDateTime, formatKzt } from '../format'
import type { MailMessage } from '../mail'
import { activeRefunds, loadMarks } from '../orderMoney/recalc'
import { fail, type MoneyReply, NO_ORDER, type Who } from '../orderMoney/reply'
import {
  type LetterContext,
  lessonParts,
  letterContext,
  previewText,
  readNote,
  toMail,
} from './context'
import type { LetterPreview } from './launchLetters'
import { deliverAll, mailReady, type Notice, noticeText, sentText, skipAll } from './notices'
import { readTransfers, type Transfer } from './transfer'

const options = { overrideAccess: true, depth: 0 } as const
type Item = NonNullable<Order['items']>[number]

type Person = { key: string; name: string; email: string | null; payer: boolean }

/** Перемена в заказе, о которой пишем: перевод или возврат. */
export type OrderEvent = {
  key: string
  kind: 'transfer' | 'refund'
  title: string
  people: Person[]
  transfer?: { row: Transfer; item: Item }
  refund?: OrderPayment
}

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

const buyerOf = (order: Order): Person => {
  const email = normalizeEmail(order.buyer.email) || null
  return {
    key: email ?? order.buyer.phone,
    name: [order.buyer.company, order.buyer.name].filter(Boolean).join(', '),
    email,
    payer: true,
  }
}

/** Слушатели строки заказа — кроме самого покупателя. */
function listenersOf(item: Item, buyer: Person): Person[] {
  const people = new Map<string, Person>()
  for (const person of item.listeners ?? []) {
    const email = normalizeEmail(person.email) || null
    const key = email ?? (person.phone || person.name)
    if (key !== buyer.key) people.set(key, { key, name: person.name, email, payer: false })
  }
  return [...people.values()]
}

/**
 * Перемены заказа, новые сверху. Перевели дважды — пишем только о последнем переводе: в письме нынешняя
 * группа. От курса уже отказались — о переводе писать не о чем.
 */
export function orderEvents(order: Order, marks: OrderPayment[]): OrderEvent[] {
  const buyer = buyerOf(order)
  const transfers = readTransfers(order)
  const last = new Map(transfers.map((row) => [row.item, row]))
  const moves = [...last.values()].flatMap((row) => {
    const item = (order.items ?? []).find((one) => one.id === row.item)
    if (!item || !isLive(item) || relId(item.launch) !== row.to.launch) return []
    return [
      {
        at: row.at,
        key: `transfer:${row.id}`,
        kind: 'transfer' as const,
        title: `Перевод ${formatDateTime(row.at)}: ${row.from.was} → ${row.to.text}. Перевёл: ${row.by}${row.reason ? `, причина: ${row.reason}` : ''}`,
        people: [buyer, ...listenersOf(item, buyer)],
        transfer: { row, item },
      },
    ]
  })
  const refunds = activeRefunds(marks).map((mark) => ({
    at: mark.createdAt,
    key: `refund:${mark.id}`,
    kind: 'refund' as const,
    title: `Возврат ${formatDateTime(mark.createdAt)}: ${formatKzt(mark.amount)}, ${METHOD_LABELS[mark.method].toLowerCase()}`,
    people: [buyer],
    refund: mark,
  }))
  return [...moves, ...refunds]
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ at: _, ...event }) => event)
}

/** Письмо о возврате: от каких курсов отказались и сколько вернули всего. */
function refundText(
  order: Order,
  marks: OrderPayment[],
  mark: OrderPayment,
  context: LetterContext,
  note: string,
) {
  const rows = activeRefunds(marks)
  const items = order.items ?? []
  const own = new Set(Array.isArray(mark.refusedItems) ? mark.refusedItems.map(String) : [])
  const refused = items.filter((item) =>
    own.size ? own.has(String(item.id)) : mark.place === 'leave' && item.refusedAt,
  )
  const about = refused.length ? refused : items.filter(isLive)
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  const names = refused.flatMap((item) => (item.listeners ?? []).map((person) => person.name))
  const others = order.buyer.type === 'company' || names.some((name) => name !== order.buyer.name)
  return refundLetter({
    titles: [...new Set(about.map((item) => item.courseTitle))].concat(
      items.length ? [] : [order.courseTitle ?? 'Курс'],
    ),
    amount: mark.amount,
    came: (order.received ?? 0) + total,
    back: rows
      .filter((row) => row.createdAt <= mark.createdAt)
      .reduce((sum, row) => sum + row.amount, 0),
    method: mark.method,
    place: mark.place ?? null,
    people: others ? names : [],
    left: order.leftToPay ? `К оплате: ${formatKzt(order.leftToPay)}.` : null,
    phone: context.phone,
    refundUrl: context.refundUrl,
    number: order.number,
    note,
  })
}

async function letterFor(
  payload: Payload,
  context: LetterContext,
  order: Order,
  marks: OrderPayment[],
  event: OrderEvent,
  person: Person,
  note: string,
): Promise<MailMessage | null> {
  if (event.refund)
    return toMail(
      person.email ?? '',
      refundText(order, marks, event.refund, context, note),
      context,
    )
  if (!event.transfer) return null
  const { row, item } = event.transfer
  const launch = await payload.findByID({
    collection: 'launches',
    id: row.to.launch,
    disableErrors: true,
    ...options,
  })
  if (!launch) return null
  const held = placeHeld(order)
  const parts = await lessonParts(payload, context, launch, { order, item }, person.payer)
  const names = (item.listeners ?? []).map((one) => one.name)
  const self = names.length === 1 && names[0] === order.buyer.name
  const was =
    row.from.course === item.courseTitle ? row.from.was : `${row.from.course}, ${row.from.was}`
  const letter = transferLetter({
    title: item.courseTitle,
    was,
    payer: person.payer,
    people: person.payer && !self ? names : [],
    company: order.buyer.type === 'company',
    held,
    cabinetUrl: context.cabinetUrl,
    phone: context.phone,
    number: order.number,
    note,
    ...parts,
  })
  return toMail(person.email ?? '', letter, context, held ? parts.attachments : undefined)
}

export type OrderEventView = {
  key: string
  title: string
  people: {
    key: string
    name: string
    contact: string
    email: boolean
    pending: boolean
    notice: string | null
  }[]
  /** Почему письма пока нет: сначала решите, что с местом. */
  blocked: string | null
  letters: LetterPreview[]
}

const noticeKey = (event: OrderEvent, person: Person) => `${event.key}:${person.key}`

export async function orderNotices(payload: Payload, orderIds: number[]) {
  if (!orderIds.length) return new Map<string, ClientNotice>()
  const { docs } = await payload.find({
    collection: 'client-notices',
    where: {
      and: [{ order: { in: orderIds } }, { kind: { in: ['transfer', 'refund'] } }],
    },
    pagination: false,
    ...options,
  })
  return new Map(docs.map((notice) => [notice.key, notice]))
}

const told = (notice: ClientNotice | undefined) =>
  notice?.state === 'sent' || notice?.state === 'skipped'

/** Люди, которым о перемене ещё не сказали. */
export const untold = (event: OrderEvent, notices: Map<string, ClientNotice>) =>
  event.people.filter((person) => !told(notices.get(noticeKey(event, person))))

const undecided = (event: OrderEvent) => Boolean(event.refund && !event.refund.place)

async function load(payload: Payload, orderId: number) {
  const order = await payload.findByID({
    collection: 'orders',
    id: orderId,
    disableErrors: true,
    ...options,
  })
  if (!order) return null
  const marks = await loadMarks(payload, order.id)
  return { order, marks, events: orderEvents(order, marks) }
}

/** Письма о переменах в карточке заказа: каждая перемена, кому и готовый текст. */
export async function orderLettersView(
  payload: Payload,
  orderId: number,
  rawNote: unknown,
): Promise<OrderEventView[] | null> {
  const found = await load(payload, orderId)
  if (!found) return null
  const { order, marks, events } = found
  if (!events.length) return []
  const [context, notices] = await Promise.all([
    letterContext(payload),
    orderNotices(payload, [order.id]),
  ])
  const note = readNote(rawNote)
  const views: OrderEventView[] = []
  for (const event of events) {
    const pending = new Set(untold(event, notices).map((person) => person.key))
    const letters: LetterPreview[] = []
    if (!undecided(event))
      for (const payer of [true, false]) {
        const sample = event.people.find(
          (person) => person.payer === payer && pending.has(person.key),
        )
        const letter =
          sample && (await letterFor(payload, context, order, marks, event, sample, note))
        if (letter)
          letters.push({
            to: payer ? 'Кто оформлял заказ' : 'Слушатели',
            subject: letter.subject,
            text: previewText(letter.text),
          })
      }
    views.push({
      key: event.key,
      title: event.title,
      people: event.people.map((person) => {
        const notice = notices.get(noticeKey(event, person))
        return {
          key: person.key,
          name: person.name,
          contact: person.email ?? `нет почты${person.payer ? `, ${order.buyer.phone}` : ''}`,
          email: Boolean(person.email),
          pending: pending.has(person.key),
          notice: notice ? noticeText(notice, formatDateTime) : null,
        }
      }),
      blocked: undecided(event)
        ? 'Банк сообщил о возврате сам. Нажмите выше «Проверить возврат в банке» и укажите, что с местом, — тогда появится письмо.'
        : null,
      letters,
    })
  }
  return views
}

/** Отправить письмо о переводе или возврате либо отметить, что клиенту сообщили сами. */
export async function tellOrder(
  payload: Payload,
  input: { orderId: number; event: unknown; keys: unknown; note: unknown; skip: boolean },
  who: Who,
): Promise<MoneyReply> {
  const found = await load(payload, input.orderId)
  if (!found) return NO_ORDER
  const { order, marks, events } = found
  const event = events.find((item) => item.key === input.event)
  if (!event || undecided(event))
    return fail(409, 'Заказ только что изменился. Обновите страницу и повторите.')
  const keys = new Set(Array.isArray(input.keys) ? input.keys.map(String) : [])
  const chosen = event.people.filter((person) => keys.has(person.key))
  if (!chosen.length) return fail(400, 'Отметьте, кому сообщить.')
  const noticeOf = (person: Person): Notice => ({
    key: noticeKey(event, person),
    kind: event.kind,
    order: order.id,
    launch: event.transfer?.row.to.launch ?? null,
    person: person.key,
    name: person.name,
    email: person.email,
    version: '',
  })
  if (input.skip) {
    const done = await skipAll(payload, chosen.map(noticeOf), who.name)
    return { ok: true, message: `Отметили: сообщили сами — ${done}.` }
  }
  if (!mailReady()) return fail(502, 'Почта сайта не настроена — сообщите клиенту сами.')
  const context = await letterContext(payload)
  const note = readNote(input.note)
  const letters: { notice: Notice; letter: MailMessage }[] = []
  for (const person of chosen) {
    if (!person.email) continue
    const letter = await letterFor(payload, context, order, marks, event, person, note)
    if (letter) letters.push({ notice: noticeOf(person), letter })
  }
  if (!letters.length) return fail(400, 'У отмеченных людей нет почты — позвоните им.')
  return { ok: true, message: sentText(await deliverAll(payload, letters, who.name)) }
}
