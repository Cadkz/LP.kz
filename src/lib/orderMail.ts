import type { Payload } from 'payload'
import { PAYMENT_LABELS } from '@/domain/order.mjs'
import type { Order } from '../../payload-types'
import { formatKzt } from './format'
import { invoiceAccess, invoiceFileName, invoiceModel, invoiceUrl, loadRequisites } from './invoice'
import { renderInvoice } from './invoicePdf'
import { mailConfigured, sendMail } from './mail'

/** Что будет дальше — по способу оплаты. Онлайн-оплата и Kaspi подключаются на этапе 5. */
const NEXT: Record<Order['payment'], string> = {
  invoice:
    'Счёт на оплату — во вложении. Место в группе закрепляется после поступления оплаты. Если нужен договор или акт, ответьте на это письмо.',
  kaspi: 'Менеджер пришлёт счёт в Kaspi.kz для оплаты и подтвердит места.',
  'kaspi-credit': 'Менеджер пришлёт счёт на рассрочку в Kaspi.kz и подтвердит места.',
  card: 'Менеджер пришлёт ссылку на оплату картой и подтвердит места.',
}

/** Текст письма: номер заказа, курс, места, сумма, способ оплаты, слушатели. */
function letter(order: Order) {
  const lines = [
    'Здравствуйте!',
    '',
    `Мы получили ваш заказ ${order.number} в учебном центре «Лайн-Практик».`,
    '',
    `Курс: ${order.courseTitle}`,
    `Даты: ${order.launchText}`,
    `Мест: ${order.seats} × ${formatKzt(order.price)} = ${formatKzt(order.total)}`,
    `Оплата: ${PAYMENT_LABELS[order.payment]}${
      order.payment === 'kaspi-credit' && order.installmentMonthly && order.installmentMonths
        ? `, ${order.installmentMonths} мес. по ${formatKzt(order.installmentMonthly)}`
        : ''
    }`,
    '',
    'Слушатели (так будет в сертификатах):',
    ...(order.listeners ?? []).map((item, index) => `${index + 1}. ${item.name}`),
    '',
    NEXT[order.payment],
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
  if (mailConfigured()) {
    try {
      const attachments = []
      let link = ''
      if (order.payment === 'invoice' && order.invoiceToken) {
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
        to: [order.buyer.email],
        subject: `Заказ ${order.number}: ${order.courseTitle}`,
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
