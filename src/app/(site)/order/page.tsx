import { redirect } from 'next/navigation'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)

/**
 * Прежний адрес оформления заказа /order?course=<адрес>&launch=<ID> (до корзины, 04–07.12):
 * ссылки могли остаться в письмах и закладках. Ведёт в корзину — она сама положит туда курс.
 */
export default async function OrderPage({ searchParams }: Props) {
  const params = await searchParams
  const slug = one(params.course)?.trim() ?? ''
  if (!/^[a-z0-9][a-z0-9-]{0,119}$/.test(slug)) redirect('/cart')
  const launch = Number(one(params.launch))
  const add = Number.isSafeInteger(launch) && launch > 0 ? `${slug}:${launch}` : `${slug}:0`
  redirect(`/cart?add=${encodeURIComponent(add)}`)
}
