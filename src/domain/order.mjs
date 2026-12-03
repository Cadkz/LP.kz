// @ts-check
// Оформление заказа на курс (этап 4): покупатель (физлицо или организация), слушатели, способ
// оплаты. Чистые функции без базы: проверка формы (та же в браузере и на сервере), сумма, данные
// для сделки в Битрикс24. Курс, запуск и цену подставляет сервер из базы — от клиента берутся
// только ID запуска и число мест.

import { normalizeBin } from './bin.mjs'
import { normalizePhone } from './phone.mjs'

export const ORDER_CONSENT_VERSION = 'lp-order-2026-12-04'
export const ORDER_CONSENT_TEXT =
  'Принимаю условия договора-оферты и даю согласие на обработку моих персональных данных и данных слушателей для оформления заказа, обучения и сертификатов.'

/** Подпись под блоком слушателей (ТЗ). */
export const CERTIFICATE_NOTE = 'Данные будут использованы при оформлении сертификата.'

/** Больше стольких мест в одном заказе — корпоративная группа (как у заявок, 1–50). */
export const ORDER_SEATS_MAX = 50

export const BUYER_TYPES = /** @type {const} */ (['person', 'company'])
/** @typedef {typeof BUYER_TYPES[number]} BuyerType */

export const PAYMENT_METHODS = /** @type {const} */ (['kaspi', 'kaspi-credit', 'card', 'invoice'])
/** @typedef {typeof PAYMENT_METHODS[number]} PaymentMethod */

/** Как способ оплаты видит покупатель и менеджер. */
export const PAYMENT_LABELS = /** @type {const} */ ({
  kaspi: 'Kaspi.kz',
  'kaspi-credit': 'Рассрочка Kaspi',
  card: 'Картой онлайн',
  invoice: 'Счёт на оплату',
})

/**
 * Способы оплаты по ТЗ: физлицо — Kaspi, рассрочка Kaspi (если у курса есть), картой онлайн;
 * организация — счёт на оплату и картой онлайн.
 * @param {BuyerType} type
 * @param {boolean} installment у курса включена рассрочка Kaspi
 * @returns {PaymentMethod[]}
 */
export function paymentMethods(type, installment) {
  if (type === 'company') return ['invoice', 'card']
  return installment ? ['kaspi', 'kaspi-credit', 'card'] : ['kaspi', 'card']
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const COMMENT_MAX = 1000

/** @param {unknown} value */
const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

/** @param {string} value */
function hasControl(value) {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if ((code < 32 && code !== 9 && code !== 10) || code === 127) return true
  }
  return false
}

/** @param {unknown} raw */
const asObject = (raw) =>
  raw && typeof raw === 'object' && !Array.isArray(raw)
    ? /** @type {Record<string, unknown>} */ (raw)
    : {}

/**
 * ФИО для сертификата: хотя бы фамилия и имя, без цифр.
 * @param {string} value
 */
const fullNameOk = (value) =>
  value.length >= 5 &&
  value.length <= 150 &&
  value.split(' ').length >= 2 &&
  !/\d/.test(value) &&
  !hasControl(value)

/**
 * @param {unknown} value
 * @param {string} key
 * @param {Record<string, string>} errors
 */
function checkEmail(value, key, errors) {
  const email = text(value).toLowerCase()
  if (!email) errors[key] = 'Укажите почту'
  else if (email.length > 254 || !EMAIL.test(email))
    errors[key] = 'Проверьте почту, например name@company.kz'
  return email
}

/**
 * @param {unknown} value
 * @param {string} key
 * @param {Record<string, string>} errors
 */
function checkPhone(value, key, errors) {
  const phone = normalizePhone(value)
  if (!phone) errors[key] = 'Укажите телефон, например +7 701 123-45-67'
  return phone ?? ''
}

/**
 * @typedef {object} Buyer
 * @property {BuyerType} type
 * @property {string} name  ФИО физлица или контактное лицо организации.
 * @property {string} phone +77011234567
 * @property {string} email
 * @property {string} company  Название организации; у физлица — пустая строка.
 * @property {string} bin      БИН организации; у физлица — пустая строка.
 * @property {string} address  Юридический адрес организации; у физлица — пустая строка.
 */

/**
 * @param {Record<string, unknown>} input
 * @param {Record<string, string>} errors
 * @returns {Buyer}
 */
function checkBuyer(input, errors) {
  const type = input.type === 'company' ? 'company' : 'person'
  const name = text(input.name)
  if (type === 'person' && !fullNameOk(name))
    errors['buyer.name'] = 'Укажите фамилию и имя полностью — как в документе'
  if (type === 'company' && (name.length < 2 || name.length > 150 || hasControl(name)))
    errors['buyer.name'] = 'Укажите контактное лицо: от 2 до 150 символов'
  const phone = checkPhone(input.phone, 'buyer.phone', errors)
  const email = checkEmail(input.email, 'buyer.email', errors)
  if (type === 'person') return { type, name, phone, email, company: '', bin: '', address: '' }
  const company = text(input.company)
  if (company.length < 2 || company.length > 200 || hasControl(company))
    errors['buyer.company'] = 'Укажите название организации, например ТОО «Ромашка»'
  const bin = normalizeBin(input.bin)
  if (!bin) errors['buyer.bin'] = 'Проверьте БИН: 12 цифр, как в документах организации'
  const address = text(input.address)
  if (address.length < 5 || address.length > 300 || hasControl(address))
    errors['buyer.address'] = 'Укажите юридический адрес — он будет в счёте'
  return { type, name, phone, email, company, bin: bin ?? '', address }
}

/**
 * @typedef {object} Listener
 * @property {boolean} self  Слушатель — сам покупатель-физлицо (данные берутся из блока «Покупатель»).
 * @property {string} name
 * @property {string} phone
 * @property {string} email
 */

/**
 * Слушатели: столько блоков, сколько мест (ТЗ). Первый у физлица может быть «это я».
 * @param {unknown} raw
 * @param {number} seats
 * @param {Buyer} buyer
 * @param {Record<string, string>} errors
 * @returns {Listener[]}
 */
function checkListeners(raw, seats, buyer, errors) {
  const list = Array.isArray(raw) ? raw : []
  if (list.length !== seats) {
    errors.listeners = 'Заполните данные каждого слушателя'
    return []
  }
  return list.map((item, index) => {
    const input = asObject(item)
    if (index === 0 && buyer.type === 'person' && input.self === true)
      return { self: true, name: buyer.name, phone: buyer.phone, email: buyer.email }
    const key = `listeners.${index}`
    const name = text(input.name)
    if (!fullNameOk(name)) errors[`${key}.name`] = 'Фамилия и имя полностью — как в сертификате'
    const phone = checkPhone(input.phone, `${key}.phone`, errors)
    const email = checkEmail(input.email, `${key}.email`, errors)
    return { self: false, name, phone, email }
  })
}

/**
 * Поля формы, которые заполняет человек. Ошибки — по ключам полей (`buyer.bin`, `listeners.1.name`).
 * @param {Record<string, unknown>} input
 * @param {{ installment: boolean, seatsMax: number }} limits
 * @param {Record<string, string>} errors
 */
function checkFields(input, limits, errors) {
  const seats = Number(input.seats)
  const max = Math.min(limits.seatsMax, ORDER_SEATS_MAX)
  const seatsOk = Number.isInteger(seats) && seats >= 1 && seats <= max
  if (!seatsOk) errors.seats = `Количество мест — от 1 до ${max}`
  const buyer = checkBuyer(asObject(input.buyer), errors)
  const listeners = seatsOk ? checkListeners(input.listeners, seats, buyer, errors) : []
  const allowed = paymentMethods(buyer.type, limits.installment)
  const payment = PAYMENT_METHODS.find((method) => method === input.payment)
  if (!payment || !allowed.includes(payment)) errors.payment = 'Выберите способ оплаты'
  const comment =
    typeof input.comment === 'string' ? input.comment.replace(/\r\n?/g, '\n').trim() : ''
  if (comment.length > COMMENT_MAX || hasControl(comment))
    errors.comment = `Не длиннее ${COMMENT_MAX} символов`
  if (input.consent !== true)
    errors.consent = 'Без согласия с офертой и обработкой данных заказ оформить нельзя'
  return { seats, buyer, listeners, payment, comment }
}

/**
 * Проверка полей в браузере — мгновенные подсказки.
 * @param {unknown} raw
 * @param {{ installment: boolean, seatsMax: number }} limits
 * @returns {{ ok: true } | { ok: false, errors: Record<string, string> }}
 */
export function validateOrderFields(raw, limits) {
  /** @type {Record<string, string>} */
  const errors = {}
  checkFields(asObject(raw), limits, errors)
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true }
}

/**
 * @typedef {object} OrderRequest
 * @property {string} idempotencyKey
 * @property {number} launch
 * @property {number} seats
 * @property {Buyer} buyer
 * @property {Listener[]} listeners
 * @property {PaymentMethod} payment
 * @property {string} comment
 * @property {number} expectedTotal  Сумма, которую видел покупатель. Только для сверки.
 * @property {string | null} page
 */

/**
 * Первый шаг на сервере: ключ повтора и запуск — без них не узнать курс, рассрочку и места.
 * @param {unknown} raw
 * @returns {{ ok: true, launch: number } | { ok: false, errors: Record<string, string> }}
 */
export function readOrderLaunch(raw) {
  const input = asObject(raw)
  const launch = Number(input.launch)
  if (typeof input.idempotencyKey !== 'string' || !UUID.test(input.idempotencyKey))
    return {
      ok: false,
      errors: { form: 'Не удалось подготовить форму. Обновите страницу и попробуйте ещё раз.' },
    }
  if (!Number.isSafeInteger(launch) || launch <= 0)
    return { ok: false, errors: { form: 'Не выбраны даты курса' } }
  return { ok: true, launch }
}

/**
 * Полная проверка заказа на сервере, когда известны рассрочка курса и места запуска.
 * @param {unknown} raw
 * @param {{ installment: boolean, seatsMax: number }} limits
 * @returns {{ ok: true, value: OrderRequest } | { ok: false, errors: Record<string, string> }}
 */
export function validateOrder(raw, limits) {
  const head = readOrderLaunch(raw)
  if (!head.ok) return head
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  const fields = checkFields(input, limits, errors)
  const expectedTotal = Number(input.expectedTotal)
  if (!Number.isSafeInteger(expectedTotal) || expectedTotal < 0)
    errors.form = 'Обновите страницу: не удалось сверить сумму'
  const page =
    typeof input.page === 'string' && /^\/[^\s<>"]{0,200}$/.test(input.page) ? input.page : null
  if (Object.keys(errors).length || !fields.payment) return { ok: false, errors }
  return {
    ok: true,
    value: {
      idempotencyKey: String(input.idempotencyKey).toLowerCase(),
      launch: head.launch,
      seats: fields.seats,
      buyer: fields.buyer,
      listeners: fields.listeners,
      payment: fields.payment,
      comment: fields.comment,
      expectedTotal,
      page,
    },
  }
}

/**
 * Сумма заказа: цена за слушателя × места. Целые тенге.
 * @param {number} price
 * @param {number} seats
 */
export function orderTotal(price, seats) {
  return price * seats
}

/**
 * Платёж в месяц по рассрочке Kaspi: цена / срок, вверх до целого тенге (решение 03.12.2026,
 * пока УЦ не сказал о наценке). В заказ и сделку пишет сервер; форма показывает тем же правилом.
 * @param {number | null | undefined} price
 * @param {number | null | undefined} months
 */
export function monthlyPayment(price, months) {
  if (!price || price <= 0 || !months || months < 2) return null
  return Math.ceil(price / months)
}

/**
 * Номер заказа: LP-20261204-K7M2P (как у заявок). Дата по времени Астаны.
 * @param {Date} now
 * @param {(max: number) => number} randomIndex
 */
export function makeOrderNumber(now, randomIndex) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const date = new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10)
  let tail = ''
  for (let i = 0; i < 5; i++) tail += alphabet[randomIndex(alphabet.length)]
  return `LP-${date.replaceAll('-', '')}-${tail}`
}
