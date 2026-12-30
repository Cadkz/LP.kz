// @ts-check
// Заказ (этап 4, с 07.12 — заказ из корзины, src/domain/cartOrder.mjs): общие части — покупатель
// (физлицо или организация), слушатель, способы оплаты, номер заказа. Чистые функции без базы:
// одни и те же в браузере и на сервере.

import { normalizeBin } from './bin.mjs'
import { normalizePhone } from './phone.mjs'

/** Смысл прежний, слов меньше: ссылки стоят внутри фразы (владелец, 30.12.2026). */
export const ORDER_CONSENT_VERSION = 'lp-order-2026-12-30-short'
/** @type {{ text: string, href?: string }[]} */
export const ORDER_CONSENT_PARTS = [
  { text: 'Принимаю ' },
  { text: 'договор-оферту', href: '/about/oferta' },
  { text: ' и ' },
  { text: 'правила возврата', href: '/about/refund' },
  { text: ', даю ' },
  { text: 'согласие на обработку персональных данных', href: '/about/consent' },
  { text: ' — моих и слушателей, для заказа, обучения и сертификатов.' },
]
export const ORDER_CONSENT_TEXT = ORDER_CONSENT_PARTS.map((part) => part.text).join('')

/**
 * Согласие для заявки из корзины — без оплаты: нет даты, резерв, курс в записи (аудит 28.12.2026,
 * № 4). Покупки ещё нет, поэтому оферту не принимают — только данные. Версия своя.
 */
export const APPLY_CONSENT_VERSION = 'lp-apply-2026-12-28'
export const APPLY_CONSENT_TEXT =
  'Даю согласие на обработку моих персональных данных для ответа на эту заявку.'

/** Согласие заказа: есть за что платить — с офертой, заявка — только на данные. @param {boolean} paid */
export const orderConsent = (paid) =>
  paid
    ? { version: ORDER_CONSENT_VERSION, text: ORDER_CONSENT_TEXT }
    : { version: APPLY_CONSENT_VERSION, text: APPLY_CONSENT_TEXT }

/** Подпись под блоком слушателей (ТЗ). */
export const CERTIFICATE_NOTE = 'По этим данным выпишем сертификат.'

/** Больше стольких мест в одном заказе — корпоративная группа (как у заявок, 1–50). */
export const ORDER_SEATS_MAX = 50

export const BUYER_TYPES = /** @type {const} */ (['person', 'company'])
/** @typedef {typeof BUYER_TYPES[number]} BuyerType */

export const PAYMENT_METHODS = /** @type {const} */ ([
  'kaspi',
  'kaspi-credit',
  'card',
  'invoice',
  'none',
])
/** @typedef {typeof PAYMENT_METHODS[number]} PaymentMethod */

/** Как способ оплаты видит покупатель и менеджер. */
export const PAYMENT_LABELS = /** @type {const} */ ({
  kaspi: 'Kaspi.kz',
  'kaspi-credit': 'Рассрочка Kaspi',
  card: 'Картой онлайн',
  invoice: 'Счёт на оплату',
  none: 'Без оплаты (резерв или заявка)',
})

export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const COMMENT_MAX = 1000

/** @param {unknown} value */
export const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

/** @param {string} value */
export function hasControl(value) {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if ((code < 32 && code !== 9 && code !== 10) || code === 127) return true
  }
  return false
}

/** @param {unknown} raw */
export const asObject = (raw) =>
  raw && typeof raw === 'object' && !Array.isArray(raw)
    ? /** @type {Record<string, unknown>} */ (raw)
    : {}

/**
 * ФИО для сертификата: хотя бы фамилия и имя, без цифр.
 * @param {string} value
 */
export const fullNameOk = (value) =>
  value.length >= 5 &&
  value.length <= 150 &&
  value.split(' ').length >= 2 &&
  !/\d/.test(value) &&
  !hasControl(value)

/**
 * @param {unknown} value
 * @param {string} key
 * @param {Record<string, string>} errors
 * @param {boolean} [optional] пусто — можно (корзина только с заявками без дат, 14.12)
 */
export function checkEmail(value, key, errors, optional = false) {
  const email = text(value).toLowerCase()
  if (!email) {
    if (!optional) errors[key] = 'Укажите почту'
  } else if (email.length > 254 || !EMAIL.test(email))
    errors[key] = 'Проверьте почту, например name@company.kz'
  return email
}

/**
 * @param {unknown} value
 * @param {string} key
 * @param {Record<string, string>} errors
 */
export function checkPhone(value, key, errors) {
  const phone = normalizePhone(value)
  if (!phone) errors[key] = 'Укажите телефон, например +7 701 123-45-67'
  return phone ?? ''
}

/**
 * @typedef {object} Buyer
 * @property {BuyerType} type
 * @property {string} name  ФИО физлица или контактное лицо организации.
 * @property {string} phone +77011234567
 * @property {string} email   Пустая строка — не указана (можно только без оплаты).
 * @property {string} company  Название организации; у физлица — пустая строка.
 * @property {string} bin      БИН организации; у физлица — пустая строка.
 * @property {string} address  Юридический адрес организации; у физлица — пустая строка.
 */

/**
 * @param {Record<string, unknown>} input
 * @param {Record<string, string>} errors
 * @param {{ emailOptional?: boolean }} [options]
 * @returns {Buyer}
 */
export function checkBuyer(input, errors, options = {}) {
  const type = input.type === 'company' ? 'company' : 'person'
  const name = text(input.name)
  if (type === 'person' && !fullNameOk(name))
    errors['buyer.name'] = 'Укажите фамилию и имя полностью — как в документе'
  if (type === 'company' && (name.length < 2 || name.length > 150 || hasControl(name)))
    errors['buyer.name'] = 'Укажите контактное лицо: от 2 до 150 символов'
  const phone = checkPhone(input.phone, 'buyer.phone', errors)
  const email = checkEmail(input.email, 'buyer.email', errors, options.emailOptional)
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
 * Один слушатель. «Я сам(а)» — данные берутся из блока покупателя; можно только физлицу и только
 * у первого места курса.
 * @param {unknown} raw
 * @param {string} key  префикс ошибок: `items.0.listeners.1`
 * @param {Buyer} buyer
 * @param {boolean} canBeSelf
 * @param {Record<string, string>} errors
 * @returns {Listener}
 */
export function checkListener(raw, key, buyer, canBeSelf, errors) {
  const input = asObject(raw)
  if (canBeSelf && buyer.type === 'person' && input.self === true)
    return { self: true, name: buyer.name, phone: buyer.phone, email: buyer.email }
  const name = text(input.name)
  if (!fullNameOk(name)) errors[`${key}.name`] = 'Фамилия и имя полностью — как в сертификате'
  const phone = checkPhone(input.phone, `${key}.phone`, errors)
  const email = checkEmail(input.email, `${key}.email`, errors)
  return { self: false, name, phone, email }
}

/**
 * Комментарий покупателя: до 1000 символов, без управляющих символов.
 * @param {unknown} value
 * @param {Record<string, string>} errors
 */
export function checkComment(value, errors) {
  const comment = typeof value === 'string' ? value.replace(/\r\n?/g, '\n').trim() : ''
  if (comment.length > COMMENT_MAX || hasControl(comment))
    errors.comment = `Не длиннее ${COMMENT_MAX} символов`
  return comment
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
