// @ts-check
// Сотрудники организации после оплаты (аудит 25.12.2026, № 33): в корзине организация называет только
// число мест, а ФИО, телефон и почту вписывает по ссылке из письма об оплате. Чистые функции — проверяет
// tests/orderPeople.test.mjs; запись — src/lib/orderPeople.ts.

import { asObject, checkListener } from './order.mjs'
import { isPaidItem } from './orderMoney.mjs'

/** @typedef {{ name: string, phone: string, email: string }} Person */
/**
 * @typedef {{ id?: string | null, path?: string | null, seats: number,
 *   refusedAt?: string | null, listeners?: { name?: string | null }[] | null }} PeopleItem
 */

/** Сколько мест строки заказа ещё без имени: у резерва и заявки сотрудников не спрашиваем. */
export const emptySeats = (/** @type {PeopleItem} */ item) =>
  isPaidItem(item) && !item.refusedAt ? Math.max(0, item.seats - (item.listeners?.length ?? 0)) : 0

/** Мест без имени во всём заказе. @param {PeopleItem[] | null | undefined} items */
export const emptyPlaces = (items) => (items ?? []).reduce((sum, item) => sum + emptySeats(item), 0)

const BUYER = /** @type {import('./order.mjs').Buyer} */ ({ type: 'company' })

/**
 * Что вписали: { [id строки заказа]: [{ name, phone, email }, …] }. Совсем пустые строки пропускаем —
 * сотрудников можно вписать частями. Ошибки — по ключам полей `<id>.<номер>.name`.
 * @param {unknown} raw
 * @param {PeopleItem[]} items
 * @returns {{ ok: true, people: Map<string, Person[]> } | { ok: false, errors: Record<string, string> }}
 */
export function readPeople(raw, items) {
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  /** @type {Map<string, Person[]>} */
  const people = new Map()
  for (const item of items) {
    const id = item.id ?? ''
    const free = emptySeats(item)
    const rows = Array.isArray(input[id]) ? input[id] : []
    /** @type {Person[]} */
    const list = []
    for (const [place, row] of rows.slice(0, free).entries()) {
      const value = asObject(row)
      const blank = ['name', 'phone', 'email'].every((key) => !String(value[key] ?? '').trim())
      if (blank) continue
      const { name, phone, email } = checkListener(value, `${id}.${place}`, BUYER, false, errors)
      list.push({ name, phone, email })
    }
    if (list.length) people.set(id, list)
  }
  if (Object.keys(errors).length) return { ok: false, errors }
  if (!people.size) return { ok: false, errors: { form: 'Впишите хотя бы одного сотрудника.' } }
  return { ok: true, people }
}
