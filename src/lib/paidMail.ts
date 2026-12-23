import type { Payload } from 'payload'
import { paidLetter } from '@/domain/paidLetter.mjs'
import type { Order } from '../../payload-types'
import { mailConfigured, sendMail } from './mail'
import { calendarParts, centerAddress, orderLessons } from './sales/lessons'
import { siteUrl } from './seo'

type PaidInput = {
  amount: number
  /** Первые деньги по заказу: с календарём; доплата — коротким письмом. */
  first: boolean
  /** Оплата картой: маска карты из ответа банка. Нет — отметил менеджер. */
  card?: { mask: string | null }
  credit?: boolean
  bonus?: boolean
}

/**
 * Строка о личном кабинете в письме о первой оплате и о последней доплате; кабинет выключен — null. Организация платит за
 * слушателей: курс увидит каждый из них по своей почте.
 */
async function cabinetLine(payload: Payload, order: Order, first: boolean) {
  if (!first && (order.leftToPay ?? 0) > 0) return null
  const { enabled } = await payload.findGlobal({
    slug: 'cabinet-settings',
    overrideAccess: true,
    depth: 0,
  })
  if (!enabled) return null
  const url = `${siteUrl()}/cabinet`
  if (!first) return `Ссылки на занятия и записи уроков теперь открыты в личном кабинете: ${url}`
  return order.buyer.type === 'company'
    ? `Занятия, записи уроков и сертификат — в личном кабинете: ${url}. Каждый слушатель входит со своей почтой из заказа, при первом входе нужно зарегистрироваться.`
    : `Занятия, записи уроков и сертификат — в личном кабинете: ${url}. Войдите с этой почтой, при первом входе нужно зарегистрироваться.`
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
      bonus: input.bonus === true,
      cabinet: await cabinetLine(payload, order, input.first),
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
