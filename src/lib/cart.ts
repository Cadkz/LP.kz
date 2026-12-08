import type { Payload } from 'payload'
import {
  bookingFee,
  type CartEntry,
  type CartPath,
  cartKey,
  cartPath,
  coursePrice,
  type InstallmentRule,
  installmentRule,
  isPaidPath,
} from '@/domain/cart.mjs'
import type { CartLineInfo } from '@/domain/cartOrder.mjs'
import { ORDER_SEATS_MAX } from '@/domain/order.mjs'
import type { Course } from '../../payload-types'
import {
  type CourseCard,
  courseNames,
  FORMAT_LABELS,
  getLaunches,
  type LaunchItem,
  nextLaunch,
  toCard,
} from './catalog'
import { cardOnline, loadPaymentSettings, type PaymentSettings } from './paymentSettings'

/** Строка корзины, как её видит покупатель. Цена, путь, бронь и рассрочка — с сервера. */
export type CartLine = {
  key: string
  slug: string
  title: string
  image: string
  launchId: number | null
  /** «1–14 декабря» или null у заявки без даты. */
  period: string | null
  format: string | null
  time: string | null
  /** Цена за слушателя (с наценкой рассрочки, решение 08.12); у заявки без даты — null. */
  price: number | null
  /** Бонусы за место, если платят без рассрочки (наценка рассрочки); 0 — бонусов нет. */
  bonus: number
  seatsMax: number
  path: CartPath
  installment: InstallmentRule | null
  /** Бронь за место; null — брони нет. */
  bookingFee: number | null
}

/** Почему строка корзины поменялась, пока лежала в браузере. */
export type CartChange =
  | { kind: 'gone'; key: string; title: string | null }
  | { kind: 'moved'; key: string; to: string; title: string; period: string | null }

export type CartQuote = {
  lines: CartLine[]
  changes: CartChange[]
  cancelDays: number
  cardOnline: boolean
}

/** Курс для корзины: из базы, с программами (их названия нужны рассрочке). */
export type CartCourse = { doc: Course; card: CourseCard; launches: LaunchItem[] }

/** Опубликованные курсы по адресам вместе с видимыми запусками. */
async function loadCourses(payload: Payload, slugs: string[]) {
  const unique = [...new Set(slugs)]
  if (!unique.length) return new Map<string, CartCourse>()
  const { docs } = await payload.find({
    collection: 'courses',
    where: { and: [{ slug: { in: unique } }, { status: { equals: 'published' } }] },
    pagination: false,
    depth: 1,
    overrideAccess: true,
  })
  const launches = docs.length ? await getLaunches({ course: { in: docs.map((d) => d.id) } }) : []
  const map = new Map<string, CartCourse>()
  for (const doc of docs) {
    const own = launches.filter((launch) => launch.courseId === doc.id)
    const card = toCard(doc, own)
    map.set(card.slug, { doc, card, launches: own })
  }
  return map
}

/**
 * Запуск строки: тот, что выбран, если на него ещё можно записаться (или встать в резерв); иначе —
 * ближайший у курса; дат нет — заявка без даты (null). Заявка без даты, у курса которой
 * появились даты, становится записью на ближайший запуск.
 */
function pickLaunch(course: CartCourse, wanted: number | null) {
  const open = course.launches.filter((l) => l.state === 'sale' || l.state === 'reserve')
  const same = wanted === null ? null : (open.find((l) => l.id === wanted) ?? null)
  return same ?? nextLaunch(course.launches)
}

/** Строка корзины по курсу и запуску — по настройкам оплаты из админки. */
export function cartLine(
  course: CartCourse,
  launch: LaunchItem | null,
  settings: PaymentSettings,
): CartLine {
  const { doc, card } = course
  const state =
    launch && (launch.state === 'sale' || launch.state === 'reserve') ? launch.state : null
  const path = cartPath({ state, payNow: card.payNow })
  const base = launch ? (launch.price ?? doc.price ?? null) : null
  const paid = isPaidPath(path)
  const rule = base
    ? installmentRule(
        base,
        courseNames(doc),
        settings.installment,
        doc.installment?.months ?? null,
        Boolean(doc.installment?.off),
      )
    : null
  const priced = base ? coursePrice(base, rule) : null
  const price = priced?.price ?? null
  return {
    key: cartKey({ course: card.slug, launch: launch?.id ?? null }),
    slug: card.slug,
    title: card.title,
    image: card.image,
    launchId: launch?.id ?? null,
    period: launch?.period ?? null,
    format: launch ? FORMAT_LABELS[launch.format] : null,
    time: launch?.time ?? null,
    price,
    bonus: priced?.bonus ?? 0,
    seatsMax: Math.min(launch?.seatsMax ?? ORDER_SEATS_MAX, ORDER_SEATS_MAX),
    path,
    installment: paid ? rule : null,
    bookingFee: paid ? bookingFee(price, settings.booking) : null,
  }
}

/**
 * Корзина из браузера → строки с ценами (сервер считает всё сам) и что изменилось с тех пор,
 * как курс положили: курс сняли с сайта, запуск прошёл или отменён, у заявки появились даты.
 */
export async function quoteCart(
  payload: Payload,
  entries: CartEntry[],
): Promise<CartQuote & { courses: Map<string, CartCourse> }> {
  const [courses, settings] = await Promise.all([
    loadCourses(
      payload,
      entries.map((entry) => entry.course),
    ),
    loadPaymentSettings(payload),
  ])
  const lines: CartLine[] = []
  const changes: CartChange[] = []
  const seen = new Set<string>()
  for (const entry of entries) {
    const key = cartKey(entry)
    const course = courses.get(entry.course)
    if (!course) {
      changes.push({ kind: 'gone', key, title: null })
      continue
    }
    const line = cartLine(course, pickLaunch(course, entry.launch), settings)
    if (seen.has(line.key)) {
      // Два запуска одного курса сошлись в один — оставляем первый.
      changes.push({ kind: 'gone', key, title: line.title })
      continue
    }
    seen.add(line.key)
    if (line.key !== key)
      changes.push({ kind: 'moved', key, to: line.key, title: line.title, period: line.period })
    lines.push(line)
  }
  return {
    lines,
    changes,
    cancelDays: settings.booking.cancelDays,
    cardOnline: cardOnline(),
    courses,
  }
}

/** Что из строки нужно проверке заказа (src/domain/cartOrder.mjs). */
export const lineInfo = (line: CartLine): CartLineInfo => ({
  path: line.path,
  price: line.price,
  seatsMax: line.seatsMax,
  installment: line.installment,
  bookingFee: line.bookingFee,
})
