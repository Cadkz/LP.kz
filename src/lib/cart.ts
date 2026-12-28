import type { Payload } from 'payload'
import {
  bookingFee,
  bookingRefundable,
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
import { closedGroup, closedTitle } from '@/domain/closedGroup.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { ORDER_SEATS_MAX } from '@/domain/order.mjs'
import { type Promo, promoBase, promoFits } from '@/domain/promo.mjs'
import type { Course } from '../../payload-types'
import {
  type CourseCard,
  courseNames,
  FORMAT_LABELS,
  getClosedGroups,
  getLaunches,
  type LaunchItem,
  nextLaunch,
  toCard,
} from './catalog'
import { cardOnline, loadPaymentSettings, type PaymentSettings } from './paymentSettings'
import { loadPromo, type PromoState } from './sales/promo'

/** Строка корзины, как её видит покупатель. Цена, путь, бронь и рассрочка — с сервера. */
export type CartLine = {
  key: string
  slug: string
  /** Короткое название — то же, что в каталоге и расписании (№ 18). */
  title: string
  /** Полное название — в заказ, счёт и Битрикс24. */
  fullTitle: string
  image: string
  launchId: number | null
  /** «1–14 декабря» или null у заявки без даты. */
  period: string | null
  /** Старт и конец группы (ГГГГ-ММ-ДД…) и число занятий — для листка даты, как в расписании. */
  start: string | null
  end: string | null
  days: number | null
  /** Заявка без даты, а группа была: «Группа 9–20 марта заполнена» (аудит 28.12.2026, № 19). */
  closed: string | null
  /** Курс в записи, без группы и дат. */
  recorded: boolean
  /** Очная группа — меткой, как в расписании. */
  offline: boolean
  format: string | null
  /** «по будням» — если дни группы точно известны. */
  weekdays: string | null
  time: string | null
  /** Цена за слушателя (с наценкой рассрочки, решение 08.12); у заявки без даты — null. */
  price: number | null
  /** Цена за слушателя без скидки по промокоду; равна price, если скидки нет. */
  fullPrice: number | null
  /** Скидка по промокоду за место (fullPrice − price); 0 — нет. */
  promoOff: number
  /** Обычная цена (с наценкой), пока действует ранняя; иначе null. */
  regularPrice: number | null
  /** До какого дня действует ранняя цена (ГГГГ-ММ-ДД). */
  earlyUntil: string | null
  /** Свободных мест у запуска (вписал менеджер); null — не вписано. */
  seatsLeft: number | null
  /** Бонусы за место, если платят без рассрочки (наценка рассрочки); 0 — бонусов нет. */
  bonus: number
  seatsMax: number
  path: CartPath
  installment: InstallmentRule | null
  /** Бронь за место; null — брони нет. */
  bookingFee: number | null
  /** До старта достаточно дней: если передумать, бронь вернут (иначе перенесут). */
  bookingRefund: boolean
}

/** Почему строка корзины поменялась, пока лежала в браузере. */
export type CartChange =
  | { kind: 'gone'; key: string; title: string | null }
  | {
      kind: 'moved'
      key: string
      to: string
      title: string
      period: string | null
      /** Что стало с прежней группой: «Группу 9–20 марта отменили»; просто прошла — null. */
      was: string | null
    }

export type CartQuote = {
  lines: CartLine[]
  changes: CartChange[]
  cancelDays: number
  cardOnline: boolean
  /** Промокод из корзины: применён или почему нет; null — не вводили. */
  promo: PromoState | null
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
  const owned = docs.map((doc) => ({
    doc,
    own: launches.filter((launch) => launch.courseId === doc.id),
  }))
  // Причину узнаём только у курсов, на которые сейчас не записаться.
  const closed = await getClosedGroups(
    owned.flatMap(({ doc, own }) => (nextLaunch(own) ? [] : [doc.id])),
  )
  for (const { doc, own } of owned) {
    const card = toCard(doc, own, undefined, [], closed.get(doc.id) ?? null)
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
  promo: Promo | null = null,
): CartLine {
  const { doc, card } = course
  const state =
    launch && (launch.state === 'sale' || launch.state === 'reserve') ? launch.state : null
  const path = cartPath({ state, payNow: card.payNow })
  const full = launch ? (launch.price ?? doc.price ?? null) : null
  // Промокод уменьшает цену из расписания (до наценки рассрочки) — дальше всё как обычно.
  const base = full && promo && promoFits(promo, doc.id) ? promoBase(full, promo) : full
  const paid = isPaidPath(path)
  const ruleFor = (value: number) =>
    installmentRule(
      value,
      courseNames(doc),
      settings.installment,
      doc.installment?.months ?? null,
      Boolean(doc.installment?.off),
    )
  const rule = base ? ruleFor(base) : null
  const priced = base ? coursePrice(base, rule) : null
  const price = priced?.price ?? null
  const fullPrice = full && full !== base ? coursePrice(full, ruleFor(full)).price : price
  const regular = launch?.regularPrice ?? null
  return {
    key: cartKey({ course: card.slug, launch: launch?.id ?? null }),
    slug: card.slug,
    title: card.shortTitle,
    fullTitle: card.title,
    image: card.image,
    launchId: launch?.id ?? null,
    period: launch?.period ?? null,
    start: launch?.start ?? null,
    end: launch?.end ?? null,
    days: launch?.days ?? null,
    closed: !launch && card.closed ? closedTitle(card.closed) : null,
    recorded: card.recorded && !launch,
    offline: launch?.format === 'offline',
    format: launch ? FORMAT_LABELS[launch.format] : null,
    weekdays: launch?.weekdays ?? null,
    time: launch?.time ?? null,
    price,
    fullPrice,
    promoOff: fullPrice && price ? Math.max(0, fullPrice - price) : 0,
    regularPrice: regular ? coursePrice(regular, ruleFor(regular)).price : null,
    earlyUntil: launch?.earlyUntil ?? null,
    seatsLeft: launch?.seatsLeft ?? null,
    bonus: priced?.bonus ?? 0,
    seatsMax: Math.min(launch?.seatsLeft || launch?.seatsMax || ORDER_SEATS_MAX, ORDER_SEATS_MAX),
    path,
    installment: paid ? rule : null,
    bookingFee: paid ? bookingFee(price, settings.booking) : null,
    bookingRefund: launch
      ? bookingRefundable(launch.start, astanaToday(), settings.booking.cancelDays)
      : true,
  }
}

/** Группы, с которых корзина ушла: заполнены или отменены — словами. По ID запуска. */
async function closedLaunches(payload: Payload, ids: number[]) {
  if (!ids.length) return new Map<number, string>()
  const today = astanaToday()
  const { docs } = await payload.find({
    collection: 'launches',
    where: { id: { in: ids } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  return new Map(
    docs.flatMap((doc) => {
      const found = closedGroup([doc], today)
      return found ? [[doc.id, closedTitle(found)] as const] : []
    }),
  )
}

/**
 * Корзина из браузера → строки с ценами (сервер считает всё сам) и что изменилось с тех пор,
 * как курс положили: курс сняли с сайта, запуск прошёл или отменён, у заявки появились даты.
 */
export async function quoteCart(
  payload: Payload,
  entries: CartEntry[],
  promoCode: unknown = null,
): Promise<CartQuote & { courses: Map<string, CartCourse>; promoId: number | null }> {
  const [courses, settings, found] = await Promise.all([
    loadCourses(
      payload,
      entries.map((entry) => entry.course),
    ),
    loadPaymentSettings(payload),
    loadPromo(payload, promoCode),
  ])
  const lines: CartLine[] = []
  const changes: CartChange[] = []
  const moved: (Extract<CartChange, { kind: 'moved' }> & { launch: number | null })[] = []
  const seen = new Set<string>()
  for (const entry of entries) {
    const key = cartKey(entry)
    const course = courses.get(entry.course)
    if (!course) {
      changes.push({ kind: 'gone', key, title: null })
      continue
    }
    const line = cartLine(course, pickLaunch(course, entry.launch), settings, found.promo)
    if (seen.has(line.key)) {
      // Два запуска одного курса сошлись в один — оставляем первый.
      changes.push({ kind: 'gone', key, title: line.title })
      continue
    }
    seen.add(line.key)
    if (line.key !== key)
      moved.push({
        kind: 'moved',
        key,
        to: line.key,
        title: line.title,
        period: line.period,
        was: null,
        launch: entry.launch,
      })
    lines.push(line)
  }
  const closed = await closedLaunches(
    payload,
    moved.flatMap(({ launch }) => launch ?? []),
  )
  for (const { launch, ...change } of moved)
    changes.push({ ...change, was: (launch && closed.get(launch)) || null })
  return {
    lines,
    changes,
    cancelDays: settings.booking.cancelDays,
    cardOnline: cardOnline(),
    promo: promoState(found.state, lines),
    courses,
    promoId: found.promo ? found.id : null,
  }
}

/** Промокод действует, но ни на один курс в корзине — так и сказать. */
function promoState(state: PromoState | null, lines: CartLine[]): PromoState | null {
  if (!state?.ok) return state
  const applied = lines.some((line) => line.promoOff > 0)
  return applied
    ? state
    : { code: state.code, ok: false, error: 'Промокод не действует на курсы в корзине.' }
}

/** Что из строки нужно проверке заказа (src/domain/cartOrder.mjs). */
export const lineInfo = (line: CartLine): CartLineInfo => ({
  path: line.path,
  price: line.price,
  seatsMax: line.seatsMax,
  installment: line.installment,
  bookingFee: line.bookingFee,
})
