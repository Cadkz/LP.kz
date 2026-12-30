import type { Payload } from 'payload'
import type { LetterBlock } from '@/domain/clientLetter.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { orderRefundTerms, refundHint } from '@/domain/refundRules.mjs'
import type { Order } from '../../payload-types'
import { loadPaymentSettings } from './paymentSettings'
import type { OrderLesson } from './sales/lessons'
import { siteUrl } from './seo'

/** Курсы заказа, за которые платят, с полной ценой за все места. */
const refundCourses = (lessons: OrderLesson[]) =>
  lessons.flatMap(({ item, launch }) =>
    (item.path === 'pay' || item.path === 'confirm') && item.price
      ? [
          {
            title: item.courseTitle,
            start: dateToDay(launch.start),
            price: item.price * item.seats,
          },
        ]
      : [],
  )

/**
 * «Если передумаете» по заказу — страница оплаты и письма. `paying` — сколько платят сейчас сверх уже
 * внесённого. Заказ по прежним правилам или платить не за что — пусто.
 */
export async function orderRefund(
  payload: Payload,
  order: Order,
  lessons: OrderLesson[],
  paying: number,
): Promise<string[]> {
  const settings = await loadPaymentSettings(payload)
  const paid = (order.received ?? 0) + paying
  return orderRefundTerms({
    version: order.consent?.version,
    courses: refundCourses(lessons),
    days: settings.booking.cancelDays,
    paid,
    booking: paid < order.total,
    today: astanaToday(),
  })
}

/** То же блоком письма: условия и ссылка на правила. */
export const refundBlock = (terms: string[]): LetterBlock[] =>
  terms.length
    ? [
        { kind: 'text', text: `Если передумаете. ${terms.join(' ')}` },
        {
          kind: 'links',
          title: 'Подробнее',
          items: [{ label: 'Правила возврата', url: `${siteUrl()}/about/refund` }],
        },
      ]
    : []

/** Подсказки менеджеру в карточке заказа: сколько вернуть, если клиент отказался сегодня. */
export async function refundHints(
  payload: Payload,
  order: Order,
  lessons: OrderLesson[],
  received: number,
) {
  const settings = await loadPaymentSettings(payload)
  const courses = refundCourses(lessons)
  // Курсов несколько: внесённое делим по цене, иначе одну и ту же бронь посчитали бы дважды.
  const total = courses.reduce((sum, course) => sum + course.price, 0)
  return courses.map((course) =>
    refundHint({
      ...course,
      days: settings.booking.cancelDays,
      paid: courses.length > 1 ? Math.round((received * course.price) / total) : received,
      today: astanaToday(),
      version: order.consent?.version,
    }),
  )
}
