// @ts-check
// Заказ из корзины (07.12): несколько курсов, у каждого свой путь, места, «полностью / бронь» и
// слушатели; один покупатель и один способ оплаты на весь заказ. Проверка одна и та же в браузере
// (подсказки сразу) и на сервере. Что за курс, его путь, цену, бронь и рассрочку сервер берёт
// из базы (src/lib/cart.ts) и передаёт сюда как `lines` — от браузера только ID и выбор человека.

import { bookingAllowed, CART_MAX_LINES, cartKey, isPaidPath, readCartEntry } from './cart.mjs'
import {
  asObject,
  checkBuyer,
  checkComment,
  checkListener,
  ORDER_SEATS_MAX,
  UUID,
} from './order.mjs'

/**
 * Строка корзины, как её знает сервер.
 * @typedef {object} CartLineInfo
 * @property {import('./cart.mjs').CartPath} path
 * @property {number | null} price          цена за слушателя (у заявки без даты — null)
 * @property {number} seatsMax              сколько мест можно взять
 * @property {import('./cart.mjs').InstallmentRule | null} installment
 * @property {number | null} bookingFee     бронь за место; null — брони у курса нет
 */

/** @typedef {'card' | 'kaspi' | 'kaspi-credit' | 'invoice' | 'none'} CartMethod */

/**
 * Способы оплаты корзины: платить не за что — «без оплаты»; организации — счёт и картой;
 * физлицу — картой, Kaspi и рассрочка Kaspi, если она есть хотя бы у одного курса.
 * @param {'person' | 'company'} buyerType
 * @param {Pick<CartLineInfo, 'path' | 'installment'>[]} lines
 * @returns {CartMethod[]}
 */
export function cartMethods(buyerType, lines) {
  const paid = lines.filter((line) => isPaidPath(line.path))
  if (!paid.length) return ['none']
  if (buyerType === 'company') return ['invoice', 'card']
  return paid.some((line) => line.installment)
    ? ['card', 'kaspi', 'kaspi-credit']
    : ['card', 'kaspi']
}

/**
 * Почта необязательна (GROWTH 11, 14.12), когда в корзине только заявки без дат: платить не за
 * что, менеджер позвонит. У оплаты нужна для чека и письма, у резерва — для письма об открытии записи.
 * @param {Pick<CartLineInfo, 'path'>[]} lines
 */
export const emailOptional = (lines) =>
  lines.length > 0 && lines.every((line) => line.path === 'request')

const FORM_ERROR = 'Не удалось подготовить форму. Обновите страницу и попробуйте ещё раз.'

/**
 * Первый шаг на сервере: ключ повтора и строки корзины — без них не найти курсы в базе.
 * @param {unknown} raw
 * @returns {{ ok: true, idempotencyKey: string, entries: import('./cart.mjs').CartEntry[] }
 *   | { ok: false, errors: Record<string, string> }}
 */
export function readCartHead(raw) {
  const input = asObject(raw)
  if (typeof input.idempotencyKey !== 'string' || !UUID.test(input.idempotencyKey))
    return { ok: false, errors: { form: FORM_ERROR } }
  const items = Array.isArray(input.items) ? input.items : []
  if (!items.length) return { ok: false, errors: { form: 'Корзина пуста' } }
  if (items.length > CART_MAX_LINES)
    return { ok: false, errors: { form: `В одном заказе — не больше ${CART_MAX_LINES} курсов` } }
  const entries = items.map(readCartEntry)
  const keys = new Set()
  for (const entry of entries) {
    if (!entry || keys.has(cartKey(entry))) return { ok: false, errors: { form: FORM_ERROR } }
    keys.add(cartKey(entry))
  }
  return {
    ok: true,
    idempotencyKey: input.idempotencyKey.toLowerCase(),
    entries: /** @type {import('./cart.mjs').CartEntry[]} */ (entries),
  }
}

/**
 * @typedef {object} CartOrderItem
 * @property {number} seats
 * @property {import('./cart.mjs').PayMode} mode
 * @property {import('./order.mjs').Listener[]} listeners  у резерва, заявки и организации — пусто
 */

/**
 * Поля, которые заполняет человек. Ошибки — по ключам полей (`buyer.bin`,
 * `items.0.listeners.1.name`). Строки `items` идут в том же порядке, что `lines`.
 * @param {Record<string, unknown>} input
 * @param {CartLineInfo[]} lines
 * @param {Record<string, string>} errors
 */
function checkFields(input, lines, errors) {
  const buyer = checkBuyer(asObject(input.buyer), errors, { emailOptional: emailOptional(lines) })
  const rawItems = Array.isArray(input.items) ? input.items : []
  const allowed = cartMethods(buyer.type, lines)
  const payment = allowed.find((method) => method === input.payment)
  if (!payment) errors.payment = 'Выберите способ оплаты'
  // Бронь — только у частных лиц и не в рассрочку (14.12); иначе строка считается целиком.
  const booking = bookingAllowed(buyer.type, payment ?? '')
  /** @type {CartOrderItem[]} */
  const items = lines.map((line, index) => {
    const item = asObject(rawItems[index])
    const key = `items.${index}`
    const max = Math.min(line.seatsMax, ORDER_SEATS_MAX)
    const seats = Number(item.seats)
    const seatsOk = Number.isInteger(seats) && seats >= 1 && seats <= max
    if (!seatsOk) errors[`${key}.seats`] = `Количество мест — от 1 до ${max}`
    const paid = isPaidPath(line.path)
    const mode = paid && booking && line.bookingFee && item.mode === 'booking' ? 'booking' : 'full'
    // Организации для счёта нужно только число мест: сотрудников впишут после оплаты (25.12.2026, № 33).
    if (!paid || !seatsOk || buyer.type === 'company') return { seats, mode, listeners: [] }
    const list = Array.isArray(item.listeners) ? item.listeners : []
    if (list.length !== seats) {
      errors[`${key}.listeners`] = 'Заполните данные каждого слушателя'
      return { seats, mode, listeners: [] }
    }
    const listeners = list.map((listener, place) =>
      checkListener(listener, `${key}.listeners.${place}`, buyer, place === 0, errors),
    )
    return { seats, mode, listeners }
  })
  const comment = checkComment(input.comment, errors)
  if (input.consent !== true)
    errors.consent = lines.some((line) => isPaidPath(line.path))
      ? 'Отметьте согласие с офертой и обработкой данных — без него заказ не оформить'
      : 'Отметьте согласие на обработку данных — без него заявку не отправить'
  return { buyer, items, payment, comment }
}

/**
 * Проверка полей в браузере — мгновенные подсказки.
 * @param {unknown} raw
 * @param {CartLineInfo[]} lines
 * @returns {{ ok: true } | { ok: false, errors: Record<string, string> }}
 */
export function validateCartFields(raw, lines) {
  /** @type {Record<string, string>} */
  const errors = {}
  checkFields(asObject(raw), lines, errors)
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true }
}

/**
 * @typedef {object} CartOrderRequest
 * @property {string} idempotencyKey
 * @property {import('./cart.mjs').CartEntry[]} entries
 * @property {CartOrderItem[]} items
 * @property {import('./order.mjs').Buyer} buyer
 * @property {CartMethod} payment
 * @property {string} comment
 * @property {{ payNow: number, total: number }} expected  суммы, которые видел покупатель (только для сверки)
 * @property {string | null} page
 */

/**
 * Полная проверка заказа на сервере, когда известны строки из базы.
 * @param {unknown} raw
 * @param {CartLineInfo[]} lines
 * @returns {{ ok: true, value: CartOrderRequest } | { ok: false, errors: Record<string, string> }}
 */
export function validateCartOrder(raw, lines) {
  const head = readCartHead(raw)
  if (!head.ok) return head
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  const fields = checkFields(input, lines, errors)
  const expected = asObject(input.expected)
  const payNow = Number(expected.payNow)
  const total = Number(expected.total)
  if (![payNow, total].every((n) => Number.isSafeInteger(n) && n >= 0))
    errors.form = 'Обновите страницу: не удалось сверить сумму'
  const page =
    typeof input.page === 'string' && /^\/[^\s<>"]{0,200}$/.test(input.page) ? input.page : null
  if (Object.keys(errors).length || !fields.payment) return { ok: false, errors }
  return {
    ok: true,
    value: {
      idempotencyKey: head.idempotencyKey,
      entries: head.entries.map((entry, index) => ({
        ...entry,
        seats: fields.items[index]?.seats ?? entry.seats,
        mode: fields.items[index]?.mode ?? 'full',
      })),
      items: fields.items,
      buyer: fields.buyer,
      payment: fields.payment,
      comment: fields.comment,
      expected: { payNow, total },
      page,
    },
  }
}
