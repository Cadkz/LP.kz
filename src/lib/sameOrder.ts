import type { Payload } from 'payload'
import type { CartEntry } from '@/domain/cart.mjs'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { normalizePhone } from '@/domain/phone.mjs'
import { orderInForce, SAME_ORDER_DAYS, sameCourses } from '@/domain/sameOrder.mjs'
import type { Order } from '../../payload-types'
import type { Viewer } from './cabinet/viewer'
import { siteMode } from './courseRequest'
import { orderByKey, payPath } from './halyk'

/** Прежний заказ для подсказки в корзине. */
export type SameOrder = {
  /** «29 декабря». */
  date: string
  courses: string[]
  /** За него не платят: это заявка. */
  application: boolean
  href: string
}

const KNOWN_MAX = 10

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Номера и ключи заказов, оформленных в этом браузере. */
export function readKnown(raw: unknown) {
  return (Array.isArray(raw) ? raw : []).slice(0, KNOWN_MAX).flatMap((item) => {
    const number = item?.number
    const key = item?.key
    return typeof number === 'string' && typeof key === 'string' ? [{ number, key }] : []
  })
}

/**
 * Заказы, которые можно показать этому человеку. Без входа — только оформленные в этом же браузере (у него
 * есть ключ) и на этот же телефон: по чужому телефону или за чужим компьютером сайт не скажет ничего. По
 * входу в кабинет — заказы на его почты.
 */
async function ownOrders(
  payload: Payload,
  known: { number: string; key: string }[],
  phone: string | null,
  viewer: Viewer | null,
) {
  const mine = phone
    ? (await Promise.all(known.map(({ number, key }) => orderByKey(payload, number, key)))).flatMap(
        (order) =>
          order && normalizePhone(order.buyer.phone) === phone ? [{ order, cabinet: false }] : [],
      )
    : []
  if (!viewer?.student || viewer.preview || viewer.subject.kind !== 'email') return mine
  const { docs } = await payload.find({
    collection: 'orders',
    where: { 'buyer.email': { in: viewer.subject.emails } },
    sort: '-createdAt',
    limit: 50,
    depth: 0,
    overrideAccess: true,
  })
  return [...docs.map((order) => ({ order, cabinet: true })), ...mine]
}

/** Последний заказ этого человека на курс и группу из корзины, который ещё в силе; нет — null. */
export async function findSameOrder(
  payload: Payload,
  input: {
    entries: CartEntry[]
    known: { number: string; key: string }[]
    phone: string | null
    viewer: Viewer | null
  },
): Promise<SameOrder | null> {
  const orders = await ownOrders(payload, input.known, input.phone, input.viewer)
  if (!orders.length || !input.entries.length) return null
  const { docs: courses } = await payload.find({
    collection: 'courses',
    where: { slug: { in: input.entries.map((entry) => entry.course) } },
    select: { slug: true },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  const ids = new Map(courses.map((course) => [course.slug, course.id]))
  const wanted = input.entries.flatMap((entry) => {
    const course = ids.get(entry.course)
    return course ? [{ course, launch: entry.launch }] : []
  })
  const since = Date.now() - SAME_ORDER_DAYS * 86_400_000
  const titles = (order: Order) =>
    sameCourses(
      wanted,
      (order.items ?? []).map((item) => ({
        course: relId(item.course),
        launch: relId(item.launch),
        title: item.courseTitle,
        refusedAt: item.refusedAt,
      })),
    )
  const [found] = orders
    .filter(
      ({ order }) =>
        order.mode === siteMode() &&
        orderInForce(order.moneyState) &&
        Date.parse(order.createdAt) > since,
    )
    .map((item) => ({ ...item, courses: titles(item.order) }))
    .filter(({ courses: same }) => same.length > 0)
    .sort((a, b) => b.order.createdAt.localeCompare(a.order.createdAt))
  if (!found) return null
  const { order, cabinet } = found
  return {
    date: dayText(dateToDay(order.createdAt), astanaToday()),
    courses: found.courses,
    application: order.moneyState === 'none',
    href: cabinet ? '/cabinet/orders' : payPath(order.number, order.invoiceToken ?? ''),
  }
}
