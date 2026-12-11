import type { Payload } from 'payload'
import type { Order } from '../../payload-types'
import { formatKzt } from './format'
import { mailConfigured, sendMail } from './mail'

/**
 * Письмо «Оплата получена» после подтверждения банка. Ошибка письма ничего не ломает: оплата уже
 * записана в заказ и ушла менеджеру в сделку.
 */
export async function sendPaidMail(
  payload: Payload,
  order: Order,
  amount: number,
  cardMask: string | null,
) {
  if (!mailConfigured() || !order.buyer.email) return false
  try {
    const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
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
      'Если есть вопросы — просто ответьте на это письмо.',
      '',
      'Учебный центр «Лайн-Практик», l-p.kz',
    ].join('\n')
    const sent = await sendMail({
      to: [order.buyer.email],
      subject: `Оплата получена: заказ ${order.number}`,
      text,
      replyTo: settings.email || undefined,
    })
    return sent.ok
  } catch (error) {
    console.error('Письмо об оплате не отправлено', error)
    return false
  }
}
