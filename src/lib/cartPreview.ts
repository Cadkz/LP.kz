import {
  type CartPath,
  INSTALLMENT_DEFAULTS,
  type InstallmentRule,
  installmentRule,
} from '../domain/cart.mjs'
import { ORDER_SEATS_MAX } from '../domain/order.mjs'
import { type CourseCard, FORMAT_LABELS, getCatalog } from './catalog'

/** Строка корзины, как её видит покупатель. Цена и рассрочка — с сервера. */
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
  price: number | null
  seatsMax: number
  path: CartPath
  installment: InstallmentRule | null
}

function toLine(card: CourseCard, path: CartPath, seats: number): CartLine {
  const launch = path === 'request' ? null : card.next
  const price = path === 'request' ? null : (launch?.price ?? card.price)
  return {
    key: `${card.slug}-${launch?.id ?? 'request'}`,
    slug: card.slug,
    title: card.title,
    image: card.image,
    launchId: launch?.id ?? null,
    period: launch?.period ?? null,
    format: launch ? FORMAT_LABELS[launch.format] : null,
    time: launch?.time ?? null,
    price,
    seatsMax: Math.max(seats, Math.min(launch?.seatsMax ?? ORDER_SEATS_MAX, ORDER_SEATS_MAX)),
    path,
    installment:
      path === 'request' ? null : installmentRule(price, [card.title], INSTALLMENT_DEFAULTS),
  }
}

/**
 * Пример корзины для показа владельцу (/cart-preview): четыре настоящих курса с сайта, по одному
 * на каждый путь. Галочки «Можно оплатить сразу» ещё нет — пути назначены для примера.
 */
export async function getCartPreview() {
  const { courses } = await getCatalog()
  const used = new Set<string>()
  const pick = (test: (card: CourseCard) => boolean) => {
    const card = courses.find((item) => !used.has(item.slug) && test(item))
    if (card) used.add(card.slug)
    return card ?? null
  }
  const onSale = (card: CourseCard) => card.next?.state === 'sale' && Boolean(card.next.price)
  const pay =
    pick(
      (card) => onSale(card) && /revit/i.test(card.title) && (card.next?.price ?? 0) >= 150_000,
    ) ?? pick(onSale)
  const confirm = pick((card) => onSale(card) && (card.next?.price ?? 0) < 150_000) ?? pick(onSale)
  const reserve = pick((card) => card.action === 'reserve' && Boolean(card.next))
  const request = pick((card) => card.action === 'corporate')
  const lines: { card: CourseCard | null; path: CartPath; seats: number }[] = [
    { card: pay, path: 'pay', seats: 2 },
    { card: confirm, path: 'confirm', seats: 1 },
    { card: reserve, path: 'reserve', seats: 1 },
    { card: request, path: 'request', seats: 3 },
  ]
  return lines.flatMap(({ card, path, seats }) =>
    card ? [{ line: toLine(card, path, seats), seats }] : [],
  )
}
