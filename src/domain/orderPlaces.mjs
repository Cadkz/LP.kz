// @ts-check
// Места в заказе (аудит 28.12.2026, № 41 и 43): перевести или отказаться может не весь заказ, а один
// курс из двух или один сотрудник из пяти. Чистые функции: разделить строку заказа, не потеряв ни
// тенге, и посчитать, сколько свободных мест вернуть одной группе и занять в другой.

import { isPaidItem } from './orderMoney.mjs'

/**
 * @typedef {{ id?: string | null, name?: string | null, phone?: string | null, email?: string | null }} Listener
 * @typedef {{ id?: string | null, path: string, launch?: number | { id: number } | null,
 *   courseTitle: string, seats: number, price?: number | null, due?: number | null,
 *   rest?: number | null, bonus?: number | null, installmentMonthly?: number | null,
 *   listeners?: Listener[] | null, refusedAt?: string | null }} Item
 * @typedef {{ key: string, course: string, name: string }} Seat   key — «<строка заказа>:<место>»
 */

/** Строка заказа, за которую платят и от которой не отказались. @param {Item} item */
export const isLive = (item) => isPaidItem(item) && !item.refusedAt

const launchOf = (/** @type {Item} */ item) =>
  item.launch && typeof item.launch === 'object' ? item.launch.id : (item.launch ?? null)

/** Клиент отказался от всех курсов заказа. @param {Item[]} items */
export const refusedAll = (items) => {
  const paid = items.filter(isPaidItem)
  return paid.length > 0 && paid.every((item) => item.refusedAt)
}

/**
 * Места заказа для выбора «кого переводим» и «кто отказался».
 * @param {Item[]} items
 * @returns {Seat[]}
 */
export const seatList = (items) =>
  items.filter(isLive).flatMap((item) =>
    Array.from({ length: item.seats }, (_, i) => ({
      key: `${item.id}:${i}`,
      course: item.courseTitle,
      name: item.listeners?.[i]?.name?.trim() || `Место ${i + 1}, имя не вписано`,
    })),
  )

/** Деньги строки, которые делятся по местам. */
const SHARED = /** @type {const} */ (['due', 'rest', 'bonus', 'installmentMonthly'])

/**
 * Разделить строку: выбранные места — в новую строку, суммы — по числу мест, вместе прежние.
 * @template {Item} T
 * @param {T} item
 * @param {number[]} picked номера мест
 * @param {string} id номер новой строки
 * @returns {{ rest: T, part: T, moves: [string, string][] }} moves — как теперь зовутся места
 */
function split(item, picked, id) {
  const own = new Set(picked)
  const people = item.listeners ?? []
  const part = { ...item, id, seats: own.size }
  const rest = { ...item, seats: item.seats - own.size }
  for (const name of SHARED) {
    const value = item[name]
    if (!value) continue
    const share = Math.round((value * own.size) / item.seats)
    Object.assign(part, { [name]: share })
    Object.assign(rest, { [name]: value - share })
  }
  // Номера строк слушателей в базе свои у каждой строки заказа: в новой их выдаст база.
  part.listeners = people.filter((_, i) => own.has(i)).map(({ id: _, ...person }) => person)
  rest.listeners = people.filter((_, i) => !own.has(i))
  /** @type {[string, string][]} */
  const moves = []
  let taken = 0
  let left = 0
  for (let i = 0; i < item.seats; i++)
    moves.push(
      own.has(i)
        ? [`${item.id}:${i}`, `${id}:${taken++}`]
        : [`${item.id}:${i}`, `${item.id}:${left++}`],
    )
  // Сначала переезжают выбранные: освободившиеся номера занимают оставшиеся.
  moves.sort((a, b) => Number(b[1].startsWith(`${id}:`)) - Number(a[1].startsWith(`${id}:`)))
  return { rest, part, moves: moves.filter(([from, to]) => from !== to) }
}

/**
 * Выбранные места — отдельными строками заказа. Выбрали все места строки — она остаётся целой.
 * Мест без имени может быть больше, чем слушателей: имена стоят первыми, номера не сдвигаются.
 * @template {Item} T
 * @param {T[]} items
 * @param {string[]} keys места из seatList
 * @param {() => string} newId
 * @returns {{ items: T[], picked: string[], moves: [string, string][] } | null} picked — номера строк с
 *   выбранными местами; null — таких мест в заказе уже нет
 */
export function pickSeats(items, keys, newId) {
  const known = new Set(seatList(items).map((seat) => seat.key))
  if (!keys.length || keys.some((key) => !known.has(key))) return null
  /** @type {T[]} */
  const next = []
  /** @type {string[]} */
  const picked = []
  /** @type {[string, string][]} */
  const moves = []
  for (const item of items) {
    const own = [...new Set(keys)]
      .filter((key) => key.startsWith(`${item.id}:`))
      .map((key) => Number(key.slice(key.lastIndexOf(':') + 1)))
    if (!own.length || own.length === item.seats) {
      next.push(item)
      if (own.length) picked.push(String(item.id))
      continue
    }
    const parts = split(item, own, newId())
    next.push(parts.rest, parts.part)
    picked.push(String(parts.part.id))
    moves.push(...parts.moves)
  }
  return { items: next, picked, moves }
}

const cost = (/** @type {Item} */ item) => (item.price ?? 0) * item.seats
const total = (/** @type {Item[]} */ items, /** @type {(item: Item) => number} */ value) =>
  items.reduce((sum, item) => sum + value(item), 0)

/**
 * Сколько больше не ждём от клиента, когда он отказался от части курсов: внесены только брони —
 * остаток по этим курсам, иначе — их доля в остатке заказа. Отказался от всего — весь остаток.
 * @param {Item[]} items строки до отказа (уже разделённые)
 * @param {string[]} refused номера строк, от которых отказались
 * @param {number} left остаток по заказу до отказа
 */
export function waivedBy(items, refused, left) {
  const live = items.filter(isLive)
  const gone = live.filter((item) => refused.includes(String(item.id)))
  if (gone.length === live.length) return left
  const rest = (/** @type {Item} */ item) => item.rest ?? 0
  if (total(live, rest) === left) return total(gone, rest)
  const all = total(live, cost)
  return all > 0 ? Math.min(left, Math.round((left * total(gone, cost)) / all)) : 0
}

/** @typedef {{ launch: number, seats: number, item?: string }} Taken   снято мест у группы за строку */

/**
 * Что изменить в свободных местах групп: `free` — вернуть, `take` — занять. Помним, сколько сняли за
 * каждую строку (в том числе ноль: у группы места не вписаны), поэтому повторный вызов и доплата ничего
 * не меняют. До 28.12.2026 запомнено только «группа — места»: такие записи сначала раскладываем по
 * строкам, новых мест за них не снимаем.
 * @param {Taken[] | null} taken
 * @param {Item[]} items
 * @param {boolean} hold место за клиентом (деньги есть, заказ не закрыт)
 * @returns {{ free: Taken[], take: Required<Taken>[], keep: Required<Taken>[] }}
 */
export function seatPlan(taken, items, hold) {
  const wanted = hold ? items.filter((item) => isLive(item) && launchOf(item)) : []
  const known = byItem(taken, items)
  /** @type {{ free: Taken[], take: Required<Taken>[], keep: Required<Taken>[] }} */
  const plan = { free: [], take: [], keep: [] }
  for (const row of known) {
    const item = wanted.find((one) => String(one.id) === row.item && launchOf(one) === row.launch)
    const stays = item ? Math.min(row.seats, item.seats) : 0
    if (row.seats > stays) plan.free.push({ launch: row.launch, seats: row.seats - stays })
    if (item) plan.keep.push({ ...row, seats: stays })
  }
  for (const item of wanted) {
    const id = String(item.id)
    if (plan.keep.some((row) => row.item === id)) continue
    plan.take.push({ item: id, launch: launchOf(item) ?? 0, seats: item.seats })
  }
  return plan
}

/** @param {Taken[] | null} taken @param {Item[]} items @returns {Required<Taken>[]} */
export function byItem(taken, items) {
  if (!taken) return []
  if (taken.length && taken.every((row) => row.item))
    return taken.map((row) => ({ ...row, item: String(row.item) }))
  const old = [...taken]
  return items
    .filter((item) => isPaidItem(item) && launchOf(item))
    .map((item) => {
      const at = old.findIndex((row) => row.launch === launchOf(item))
      const row = at >= 0 ? old.splice(at, 1)[0] : undefined
      return { item: String(item.id), launch: launchOf(item) ?? 0, seats: row?.seats ?? 0 }
    })
}
