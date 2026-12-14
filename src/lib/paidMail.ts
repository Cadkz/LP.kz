import type { Payload } from 'payload'
import type { Order } from '../../payload-types'
import { formatKzt } from './format'
import { mailConfigured, sendMail } from './mail'
import { calendarParts, centerAddress, orderLessons } from './sales/lessons'

/**
 * Письмо «Оплата получена» после подтверждения банка — с «Добавить в календарь» (GROWTH 5): файл
 * .ics во вложении и ссылка на Google Календарь для первого занятия каждого курса. Ошибка письма
 * ничего не ломает: оплата уже записана в заказ и ушла менеджеру в сделку.
 */
export async function sendPaidMail(
  payload: Payload,
  order: Order,
  amount: number,
  cardMask: string | null,
) {
  if (!mailConfigured() || !order.buyer.email) return false
  try {
    const [{ address, email }, lessons] = await Promise.all([
      centerAddress(payload),
      orderLessons(payload, order),
    ])
    const calendar = calendarParts(order, lessons, address)
    const test = order.mode === 'demo' ? ' (тестовая копия сайта, деньги не списывались)' : ''
    const text = [
      'Здравствуйте!',
      '',
      `Оплата по заказу ${order.number} получена${test}: ${formatKzt(amount)}${cardMask ? `, карта ${cardMask}` : ''}.`,
      '',
      order.rest
        ? `Остаток по броням — ${formatKzt(order.rest)} — до старта курса.`
        : 'Менеджер свяжется с вами и подтвердит места в группе.',
      '',
      ...(calendar.lines.length ? [...calendar.lines, ''] : []),
      'Накануне старта и в день начала пришлём напоминание со ссылкой на занятие или адресом.',
      '',
      'Если есть вопросы — просто ответьте на это письмо.',
      '',
      'Учебный центр «Лайн-Практик», l-p.kz',
    ].join('\n')
    const sent = await sendMail({
      to: [order.buyer.email],
      subject: `Оплата получена: заказ ${order.number}`,
      text,
      replyTo: email || undefined,
      attachments: calendar.attachment ? [calendar.attachment] : undefined,
    })
    return sent.ok
  } catch (error) {
    console.error('Письмо об оплате не отправлено', error)
    return false
  }
}
