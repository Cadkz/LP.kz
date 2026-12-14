import type { Payload } from 'payload'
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

/** Что будет дальше — по способу оплаты. Онлайн-оплата картой подключается на этапе 5. */
const NEXT: Record<Order['payment'], string> = {
  invoice:
    'Счёт на курсы, которые можно оплатить сейчас, — во вложении; на остальные менеджер выставит счёт после подтверждения мест. Место в группе закрепляется после поступления оплаты. Если нужен договор или акт, ответьте на это письмо.',
  kaspi: 'Менеджер выставит счёт в Kaspi.kz на ваш номер и подтвердит места.',
  'kaspi-credit': 'Менеджер выставит счёт на рассрочку в Kaspi.kz на ваш номер и подтвердит места.',
  card: 'Менеджер пришлёт ссылку на оплату картой (страница Halyk Bank) и подтвердит места.',
  none: 'Платить сейчас ничего не нужно: менеджер свяжется с вами. Когда откроется запись на курс из резерва, мы напишем.',
}

const PATH_TEXT = {
  pay: 'можно оплатить сейчас',
  confirm: 'места подтвердит менеджер',
  reserve: 'резерв — напишем, когда откроется запись',
  request: 'заявка — менеджер подберёт даты',
} as const

type Item = NonNullable<Order['items']>[number]

/** Курс в письме: даты, путь, места и деньги, слушатели. */
function itemLines(item: Item, index: number, count: number) {
  const head = count > 1 ? `${index + 1}. ` : ''
  const rows = [
    `${head}${item.courseTitle}`,
    `   ${item.launchText || 'дата не назначена'} — ${PATH_TEXT[item.path]}`,
  ]
  if ((item.path === 'pay' || item.path === 'confirm') && item.price) {
    const full = item.price * item.seats
    rows.push(`   Мест: ${item.seats} × ${formatKzt(item.price)} = ${formatKzt(full)}`)
    if (item.mode === 'booking' && item.due)
      rows.push(
        `   Бронь: ${formatKzt(item.due)}, остаток ${formatKzt(item.rest ?? 0)} — до старта`,
      )
    if (item.installmentMonthly && item.installmentMonths)
      rows.push(
        `   Рассрочка Kaspi: ${item.installmentMonths} мес. по ${formatKzt(item.installmentMonthly)}`,
      )
  } else rows.push(`   Человек: ${item.seats}`)
  const listeners = item.listeners ?? []
  if (listeners.length)
    rows.push(
      '   Слушатели (так будет в сертификатах):',
      ...listeners.map((person, n) => `   ${n + 1}) ${person.name}`),
    )
  return rows
}

/** Заказ на один курс (до корзины, 04–07.12). */
function singleLines(order: Order) {
  return [
    `Курс: ${order.courseTitle}`,
    `Даты: ${order.launchText}`,
    `Мест: ${order.seats} × ${formatKzt(order.price ?? 0)} = ${formatKzt(order.total)}`,
    '',
    'Слушатели (так будет в сертификатах):',
    ...(order.listeners ?? []).map((item, index) => `${index + 1}. ${item.name}`),
  ]
}

/** Тема письма: курс или «курс и ещё N». */
function subject(order: Order) {
  const items = order.items ?? []
  const first = items[0]?.courseTitle ?? order.courseTitle ?? 'курсы'
  return items.length > 1 ? `${first} и ещё ${items.length - 1}` : first
}

/** Текст письма: номер заказа, курсы, суммы, способ оплаты, слушатели, что дальше. */
function letter(order: Order) {
  const items = order.items ?? []
  const money = [
    order.payNow ? `Оплатить сейчас: ${formatKzt(order.payNow)}` : '',
    order.afterConfirm ? `После подтверждения менеджера: ${formatKzt(order.afterConfirm)}` : '',
    order.rest ? `Остаток по броням — до старта: ${formatKzt(order.rest)}` : '',
    order.total ? `Всего по заказу: ${formatKzt(order.total)}` : '',
    order.bonus
      ? `Бонусы: ${formatKzt(order.bonus)} — начислим после полной оплаты, действуют 12 месяцев, ими можно оплатить следующие курсы и целиком`
      : '',
  ].filter(Boolean)
  const lines = [
    'Здравствуйте!',
    '',
    `Мы получили ваш заказ ${order.number} в учебном центре «Лайн-Практик».`,
    '',
    ...(items.length
      ? items.flatMap((item, index) => [...itemLines(item, index, items.length), ''])
      : [...singleLines(order), '']),
    ...money,
    `Оплата: ${PAYMENT_LABELS[order.payment]}`,
    '',
    order.payment === 'card' && order.paymentState === 'new' && order.invoiceToken
      ? `Оплатить картой (страница Halyk Bank) можно по ссылке: ${payUrl(order.number, order.invoiceToken)}\nЕсли уже оплатили — ссылка покажет, что оплата получена. После оплаты менеджер подтвердит места.`
      : NEXT[order.payment],
    '',
    'Если в данных ошибка — просто ответьте на это письмо.',
    '',
    'Учебный центр «Лайн-Практик», l-p.kz',
  ]
  return lines.join('\n')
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
      let link = ''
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
          link = `\n\nСчёт также можно открыть по ссылке: ${invoiceUrl(order.number, order.invoiceToken)}`
        }
      }
      const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
      const sent = await sendMail({
        to: [email],
        subject: `Заказ ${order.number}: ${subject(order)}`,
        text: `${letter(order)}${link}`,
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
