import type { Payload } from 'payload'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { lastPayDay, untilText } from '@/domain/invoiceTime.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { type PaidCourse, paidLetter } from '@/domain/paidLetter.mjs'
import type { Order } from '../../payload-types'
import { dueByCard, halykConfig, payUrl } from './halyk'
import { mailConfigured, sendMail } from './mail'
import { needsPeople, peopleUrl } from './orderPeople'
import {
  calendarParts,
  centerAddress,
  launchTrainers,
  lessonRows,
  type OrderLesson,
  orderLessons,
  orderUntil,
} from './sales/lessons'
import { siteUrl } from './seo'

type PaidInput = {
  amount: number
  /** Оплата картой: маска карты и был ли платёж тестовым. Нет — отметил менеджер. */
  card?: { mask: string | null; test: boolean }
  credit?: boolean
  bonus?: boolean
}

/** Адрес личного кабинета; кабинет выключен — null. */
async function cabinetUrl(payload: Payload) {
  const { enabled } = await payload.findGlobal({
    slug: 'cabinet-settings',
    overrideAccess: true,
    depth: 0,
  })
  return enabled ? `${siteUrl()}/cabinet` : null
}

/** Курсы заказа для письма: даты, время, место, тренер; имена — когда записан не только сам покупатель. */
async function paidCourses(
  payload: Payload,
  order: Order,
  lessons: OrderLesson[],
  address: string | null,
  /** Остались деньги, а даты доплаты у курсов разные — пишем у каждого свою. */
  ownDates: boolean,
): Promise<PaidCourse[]> {
  const today = astanaToday()
  const trainers = await launchTrainers(
    payload,
    lessons.map(({ launch }) => launch),
  )
  return lessons.map(({ item, launch }) => {
    const names = (item.listeners ?? []).flatMap((person) => person.name ?? [])
    const others = order.buyer.type === 'company' || names.length > 1
    return {
      title: item.courseTitle,
      startText: dayText(dateToDay(launch.start), today),
      online: launch.format !== 'offline',
      rows: [
        ...lessonRows(launch, address, trainers.get(launch.id)),
        ...(ownDates
          ? [['Доплата', untilText(lastPayDay(dateToDay(launch.start), today))] as [string, string]]
          : []),
        ...(others && names.length ? [['Записаны', names.join(', ')] as [string, string]] : []),
      ],
    }
  })
}

/**
 * Письмо после каждой оплаты — подтверждения банка или отметки менеджера: на какой курс человек
 * записан, когда старт, что дальше. К нему — первое занятие для календаря (.ics и ссылка Google).
 * Ошибка письма ничего не ломает: оплата уже записана в заказ. `order` — уже с новым остатком.
 * «off» — почты у клиента нет или почта сайта не настроена.
 */
export async function sendPaidMail(
  payload: Payload,
  order: Order,
  input: PaidInput,
): Promise<'sent' | 'failed' | 'off'> {
  if (!mailConfigured() || !order.buyer.email) return 'off'
  try {
    const [{ address, email }, lessons, cabinet] = await Promise.all([
      centerAddress(payload),
      orderLessons(payload, order),
      cabinetUrl(payload),
    ])
    const calendar = calendarParts(order, lessons, address)
    const left = order.leftToPay ?? 0
    const until = left > 0 ? orderUntil(lessons) : null
    const method = input.card ? 'card' : input.credit ? 'credit' : input.bonus ? 'bonus' : 'manual'
    const byCard = left > 0 && order.invoiceToken && dueByCard(order) > 0 && halykConfig()
    const letter = paidLetter({
      number: order.number,
      amount: input.amount,
      left,
      until,
      method,
      cardMask: input.card?.mask ?? null,
      company: order.buyer.type === 'company',
      test: input.card ? input.card.test : order.mode === 'demo',
      courses: await paidCourses(
        payload,
        order,
        lessons,
        address,
        left > 0 && !until && lessons.length > 1,
      ),
      cabinetUrl: cabinet,
      peopleUrl:
        needsPeople(order) && order.invoiceToken
          ? peopleUrl(order.number, order.invoiceToken)
          : null,
      payUrl: byCard ? payUrl(order.number, order.invoiceToken ?? '') : null,
      calendar: calendar.links,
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
