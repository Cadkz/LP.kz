import { randomBytes } from 'node:crypto'
import type { PayloadRequest } from 'payload'
import type { RefundPlace } from '@/domain/orderMoney.mjs'
import { isLive, pickSeats, waivedBy } from '@/domain/orderPlaces.mjs'
import type { Order } from '../../../payload-types'

const options = { overrideAccess: true, depth: 0 } as const

/** Номер строки заказа — того же вида, что выдаёт Payload. */
export const rowId = () => randomBytes(12).toString('hex')

/** Ключи мест из запроса браузера: только строки. */
export const readSeats = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.filter((key): key is string => typeof key === 'string').slice(0, 200)
    : []

/** Строку заказа разделили — места учеников в группах кабинета получают новые номера. */
export async function renameSeats(req: PayloadRequest, orderId: number, moves: [string, string][]) {
  for (const [from, to] of moves)
    await req.payload.update({
      collection: 'group-members',
      where: { seatKey: { equals: `${orderId}:${from}` } },
      data: { seatKey: `${orderId}:${to}` },
      context: { enrolling: true },
      req,
      ...options,
    })
}

export type PlaceChange = {
  items: Order['items']
  /** На сколько меньше клиент теперь должен. */
  waived: number
  /** Строки заказа, от которых отказались. */
  refused: string[]
}

/**
 * Что возврат меняет в заказе. Отказался — отмечаем выбранные места (строка заказа при нужде делится), их
 * остаток больше не ждём; `seats: null` — места уже освободили этим же решением. Учится дальше или заплатит заново — курсы прежние. Мест выбрать уже не из чего
 * (второй возврат по тому же отказу, заказ до корзины) — меняются только деньги. null — выбор устарел.
 */
export async function applyPlace(
  req: PayloadRequest,
  order: Order,
  place: RefundPlace | null,
  seats: string[] | null,
  left: number,
): Promise<PlaceChange | null> {
  const items = order.items ?? []
  const settled = !seats || (!seats.length && items.some((item) => item.refusedAt))
  if (place !== 'leave' || (settled && items.some(isLive))) return { items, waived: 0, refused: [] }
  if (!items.some(isLive)) return { items, waived: left, refused: [] }
  const picked = pickSeats(items, seats ?? [], rowId)
  if (!picked) return null
  const refused = new Set(picked.picked)
  const at = new Date().toISOString()
  await renameSeats(req, order.id, picked.moves)
  return {
    items: picked.items.map((item) =>
      refused.has(String(item.id)) ? { ...item, refusedAt: at } : item,
    ),
    waived: waivedBy(picked.items, picked.picked, left),
    refused: picked.picked,
  }
}
