import type { Payload } from 'payload'
import { paidLetter } from '@/domain/paidLetter.mjs'
import type { Order } from '../../payload-types'
import { mailConfigured, sendMail } from './mail'
import { calendarParts, centerAddress, orderLessons } from './sales/lessons'

type PaidInput = {
  amount: number
  /** Первые деньги по заказу: с календарём; доплата — коротким письмом. */
  first: boolean
  /** Оплата картой: маска карты из ответа банка. Нет — отметил менеджер. */
  card?: { mask: string | null }
  credit?: boolean
}

/**
 * Письмо «Оплата получена» — после подтверждения банка или отметки менеджера. К первой оплате —
 * «Добавить в календарь» (GROWTH 5): файл .ics во вложении и ссылка на Google Календарь для
 * первого занятия каждого курса. Ошибка письма ничего не ломает: оплата уже записана в заказ.
 * `order` — уже с новым остатком. «off» — почты у клиента нет или почта сайта не настроена.
 */
export async function sendPaidMail(
  payload: Payload,
  order: Order,
  input: PaidInput,
): Promise<'sent' | 'failed' | 'off'> {
  if (!mailConfigured() || !order.buyer.email) return 'off'
  try {
    const [{ address, email }, lessons] = await Promise.all([
      centerAddress(payload),
      input.first ? orderLessons(payload, order) : [],
    ])
    const calendar = calendarParts(order, lessons, address)
    const letter = paidLetter({
      number: order.number,
      amount: input.amount,
      left: order.leftToPay ?? 0,
      first: input.first,
      card: Boolean(input.card),
      cardMask: input.card?.mask ?? null,
      credit: input.credit === true,
      test: order.mode === 'demo',
      calendar: calendar.lines,
    })
    const sent = await sendMail({
      to: [order.buyer.email],
      ...letter,
      replyTo: email || undefined,
      attachments: calendar.attachment ? [calendar.attachment] : undefined,
    })
    return sent.ok ? 'sent' : 'failed'
  } catch (error) {
    console.error('Письмо об оплате не отправлено', error)
    return 'failed'
  }
}
