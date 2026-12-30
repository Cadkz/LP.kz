import type { Payload } from 'payload'
import { waitingText } from '@/domain/cart.mjs'
import {
  clientLaunch,
  clientLetter,
  coursesTitle,
  type LetterBlock,
} from '@/domain/clientLetter.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { IIN_NOTE, invoiceTime, lastPayDay, untilText } from '@/domain/invoiceTime.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { PAYMENT_LABELS } from '@/domain/order.mjs'
import type { Order } from '../../payload-types'
import { formatKzt } from './format'
import { payUrl } from './halyk'
import {
  invoiceAccess,
  invoiceFileName,
  invoiceModel,
  invoiceRows,
  invoiceUrl,
  loadRequisites,
} from './invoice'
import { renderInvoice } from './invoicePdf'
import { mailConfigured, sendMail } from './mail'
import { orderRefund, refundBlock } from './orderRefund'
import { orderWaiting, recordedItem } from './orderWaiting'
import { type OrderLesson, orderLessons, orderUntil } from './sales/lessons'

/** Что будет дальше — по способу оплаты. Онлайн-оплата картой подключается на этапе 5. */
function nextText(order: Order, hours: string | null, invoice: boolean): string {
  const at = invoiceTime(new Date(), hours)
  switch (order.payment) {
    case 'invoice':
      return [
        invoice ? 'Счёт — во вложении.' : 'Счёт пришлём, когда подтвердим места.',
        invoice && order.afterConfirm
          ? 'На остальные курсы счёт придёт, когда подтвердим места.'
          : '',
        'Место в группе закрепим, когда поступит оплата. После неё попросим ФИО, телефон и почту сотрудников.',
        'Если нужен договор или акт, ответьте на это письмо.',
      ]
        .filter(Boolean)
        .join(' ')
    case 'kaspi':
      return `Счёт придёт в Kaspi.kz на ваш номер ${at}. ${IIN_NOTE} Место закрепим после оплаты.`
    case 'kaspi-credit':
      return `Счёт на рассрочку придёт в Kaspi.kz на ваш номер ${at}. ${IIN_NOTE}`
    case 'card':
      return 'Менеджер пришлёт ссылку на оплату картой (страница Halyk Bank) и подтвердит места.'
    default:
      return `Платить сейчас ничего не нужно. ${waitingText(orderWaiting(order))}`
  }
}

type Item = NonNullable<Order['items']>[number]

const RECORDED_TEXT = 'курс в записи — менеджер расскажет о цене и доступе'

const PATH_TEXT = {
  pay: 'можно оплатить сейчас',
  confirm: 'места подтвердит менеджер',
  reserve: 'резерв — напишем, когда откроется запись',
  request: 'заявка — менеджер подберёт даты',
} as const

/** Курс в письме: даты, места и деньги, слушатели. `start` — старт группы, от него срок доплаты. */
function itemBlock(item: Item, start: string | null): LetterBlock {
  const paid = (item.path === 'pay' || item.path === 'confirm') && item.price
  const rows: [string, string][] = recordedItem(item)
    ? [['Формат', RECORDED_TEXT]]
    : [['Когда', clientLaunch(item.launchText)]]
  if (item.path !== 'pay' && !recordedItem(item)) rows.push(['Запись', PATH_TEXT[item.path]])
  if (paid)
    rows.push([
      'Стоимость',
      item.seats > 1
        ? `${item.seats} × ${formatKzt(item.price ?? 0)} = ${formatKzt((item.price ?? 0) * item.seats)}`
        : formatKzt(item.price ?? 0),
    ])
  else if (item.seats > 1) rows.push(['Человек', String(item.seats)])
  if (paid && item.mode === 'booking' && item.due)
    rows.push([
      'Бронь',
      `${formatKzt(item.due)}, остаток ${formatKzt(item.rest ?? 0)} — ${untilText(lastPayDay(start, astanaToday()))}`,
    ])
  if (paid && item.installmentMonthly && item.installmentMonths)
    rows.push([
      'Рассрочка Kaspi',
      `${item.installmentMonths} мес. по ${formatKzt(item.installmentMonthly)}`,
    ])
  const names = (item.listeners ?? []).flatMap((person) => person.name ?? [])
  if (names.length) rows.push(['Имя в сертификате', names.join(', ')])
  return { kind: 'facts', title: item.courseTitle, rows }
}

/** Заказ на один курс (до корзины, 04–07.12). */
const singleBlock = (order: Order): LetterBlock => ({
  kind: 'facts',
  title: order.courseTitle ?? 'Курс',
  rows: [
    ['Когда', clientLaunch(order.launchText)],
    ['Стоимость', formatKzt(order.total)],
    ['Имя в сертификате', (order.listeners ?? []).map((item) => item.name).join(', ')],
  ],
})

/** Как назвать письмо: заказ, заявка без оплаты или счёт в Kaspi вместо карты по тому же заказу. */
const letterTitle = (order: Order) =>
  order.payment === 'none'
    ? 'Заявка принята'
    : order.kaspiAskedAt
      ? 'Пришлём счёт в Kaspi.kz'
      : 'Заказ принят'

/** Письмо о заказе: курсы и даты, что дальше, сумма; номер заказа — в конце. */
function letter(
  order: Order,
  invoiceLink: string | null,
  hours: string | null,
  lessons: OrderLesson[],
  /** Что вернём, если передумает (src/lib/orderRefund.ts). */
  refund: string[],
) {
  const items = order.items ?? []
  const starts = new Map(lessons.map(({ item, launch }) => [item.id, dateToDay(launch.start)]))
  const until = orderUntil(lessons)
  const title = letterTitle(order)
  const waiting = orderWaiting(order)
  const titles = items.length
    ? items.map((item) => item.courseTitle)
    : [order.courseTitle ?? 'курс']
  const online =
    order.payment === 'card' && order.paymentState === 'new' && order.invoiceToken
      ? payUrl(order.number, order.invoiceToken)
      : null
  const money: [string, string][] = []
  if (order.payNow && order.payNow !== order.total) money.push(['Сейчас', formatKzt(order.payNow)])
  if (order.afterConfirm) money.push(['После подтверждения мест', formatKzt(order.afterConfirm)])
  if (order.rest)
    money.push([until ? `Остаток — не позже ${until}` : 'Остаток до старта', formatKzt(order.rest)])
  if (order.total) money.push(['Всего', formatKzt(order.total)])
  if (money.length) money.push(['Способ', PAYMENT_LABELS[order.payment]])
  if (order.bonus)
    money.push([
      'Бонусы',
      `${formatKzt(order.bonus)} после полной оплаты — на следующие курсы, действуют 12 месяцев`,
    ])
  const blocks: LetterBlock[] = [
    { kind: 'title', text: title },
    ...(items.length
      ? items.map((item) => itemBlock(item, starts.get(item.id) ?? null))
      : [singleBlock(order)]),
    ...(money.length ? [{ kind: 'facts', title: 'Оплата', rows: money } as const] : []),
    ...(online
      ? ([
          { kind: 'button', label: `Оплатить ${formatKzt(order.payNow ?? 0)}`, url: online },
          {
            kind: 'text',
            text: 'Оплата картой — на странице Halyk Bank. Место закрепим сразу после неё. Если уже оплатили, ничего делать не нужно: подтверждение придёт отдельным письмом.',
          },
        ] as const)
      : [{ kind: 'text', text: nextText(order, hours, Boolean(invoiceLink)) } as const]),
    ...(order.payment !== 'none' && waiting.length
      ? [{ kind: 'text', text: `Курсы без оплаты. ${waitingText(waiting)}` } as const]
      : []),
    ...(invoiceLink ? [{ kind: 'button', label: 'Открыть счёт', url: invoiceLink } as const] : []),
    ...refundBlock(refund),
    {
      kind: 'small',
      lines: [
        'В данных ошибка или есть вопрос — просто ответьте на это письмо.',
        `${order.payment === 'none' ? 'Номер заявки' : 'Номер заказа'}: ${order.number}.`,
      ],
    },
  ]
  return { subject: `${title}: ${coursesTitle(titles)}`, ...clientLetter(blocks) }
}

/**
 * Письмо покупателю после заказа; организации со счётом — PDF во вложении. Итог записывается
 * в заказ («Письмо покупателю»): отправлено, ошибка или почта сайта не настроена. Ошибка письма
 * не ломает заказ — он уже сохранён и передан менеджеру.
 */
export async function sendOrderMail(payload: Payload, number: string) {
  const { docs } = await payload.find({
    collection: 'orders',
    where: { number: { equals: number } },
    limit: 1,
    overrideAccess: true,
    depth: 0,
  })
  const order = docs[0]
  if (!order) return false
  let mail: 'sent' | 'failed' | 'off' = 'off'
  // Почта необязательна, когда в корзине только заявки без дат (14.12): письма нет — менеджер позвонит.
  const email = order.buyer.email
  if (!email) return false
  if (mailConfigured()) {
    try {
      const attachments = []
      let link: string | null = null
      if (order.payment === 'invoice' && order.invoiceToken && invoiceRows(order, 'now').length) {
        const state = await loadRequisites(payload)
        const access = invoiceAccess(state)
        if (access !== 'off') {
          const pdf = await renderInvoice(invoiceModel(order, state, access))
          attachments.push({
            filename: invoiceFileName(order.number),
            content: pdf,
            contentType: 'application/pdf',
          })
          link = invoiceUrl(order.number, order.invoiceToken)
        }
      }
      const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
      const lessons = await orderLessons(payload, order)
      const refund = await orderRefund(
        payload,
        order,
        lessons,
        (order.payNow ?? 0) + (order.afterConfirm ?? 0),
      )
      const sent = await sendMail({
        to: [email],
        ...letter(order, link, settings.hours ?? null, lessons, refund),
        replyTo: settings.email || undefined,
        attachments,
      })
      mail = sent.ok ? 'sent' : 'failed'
    } catch (error) {
      console.error('Письмо о заказе не отправлено', error)
      mail = 'failed'
    }
  }
  await payload.update({
    collection: 'orders',
    id: order.id,
    data: { mail },
    overrideAccess: true,
    depth: 0,
  })
  return mail === 'sent'
}
