// @ts-check
// Брошенная корзина (GROWTH 3, 14.12.2026): человек вписал телефон в корзине, но заказ не оформил.
// Через час (настройка в админке) — письмо «продолжить оформление» со ссылкой, которая
// восстанавливает корзину, и лид менеджеру с кнопкой WhatsApp. Чистые функции без базы.

import { normalizePhone } from './phone.mjs'

/** Через столько минут без заказа корзина считается брошенной (по умолчанию). */
export const ABANDON_AFTER_DEFAULT = 60
/** Старше суток корзину уже не догоняем: напоминание через несколько дней только раздражает. */
export const ABANDON_TOO_OLD_MIN = 24 * 60

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

/** @param {unknown} value */
const text = (value) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '')

/**
 * Черновик корзины из браузера: ключ (UUID браузера), телефон обязателен, имя и почта — если
 * вписаны. Не годится — null (молча не сохраняем: это не заказ, человек ещё заполняет форму).
 * @param {unknown} raw
 */
export function readDraft(raw) {
  const input =
    raw && typeof raw === 'object' && !Array.isArray(raw)
      ? /** @type {Record<string, unknown>} */ (raw)
      : {}
  const token = text(input.token).toLowerCase()
  if (!UUID.test(token)) return null
  const buyer =
    input.buyer && typeof input.buyer === 'object'
      ? /** @type {Record<string, unknown>} */ (input.buyer)
      : {}
  const phone = normalizePhone(buyer.phone)
  if (!phone) return null
  const email = text(buyer.email).toLowerCase()
  const name = text(buyer.name).slice(0, 150)
  return {
    token,
    phone,
    name,
    email: email.length <= 254 && EMAIL.test(email) ? email : '',
    buyerType: buyer.type === 'company' ? 'company' : 'person',
    promo: text(input.promo).slice(0, 30),
  }
}

/**
 * Пора ли напоминать: черновик открыт, с последней правки прошло `after` минут, но не больше суток.
 * @param {{ state: string, updatedAt: string }} draft
 * @param {Date} now
 * @param {number} after минут
 */
export function draftDue(draft, now, after) {
  if (draft.state !== 'open') return false
  const age = (now.getTime() - new Date(draft.updatedAt).getTime()) / 60_000
  return age >= after && age < ABANDON_TOO_OLD_MIN
}

/**
 * Ссылка «написать в WhatsApp» на номер клиента с готовым первым сообщением.
 * @param {string} phone +77011234567
 * @param {string} message
 */
export function whatsappLink(phone, message) {
  const digits = phone.replace(/\D/g, '')
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}

/**
 * Имя для обращения: в корзине просят «Фамилия, имя, отчество» — берём второе слово; одно слово —
 * его. «Иванов Иван Петрович» → «Иван».
 * @param {string} name
 */
export function greetingName(name) {
  const parts = name.split(' ').filter((part) => part.length > 1)
  return (parts.length >= 2 ? parts[1] : parts[0]) ?? ''
}

/**
 * Первое сообщение менеджера клиенту в WhatsApp.
 * @param {string} name
 * @param {string} courses
 */
export function whatsappGreeting(name, courses) {
  const first = greetingName(name)
  const hello = first ? `Здравствуйте, ${first}!` : 'Здравствуйте!'
  return `${hello} Это учебный центр «Лайн-Практик». Вы смотрели курс ${courses} на сайте l-p.kz — помочь с записью или ответить на вопросы?`
}

/**
 * Лид «Брошенная корзина» для Битрикс24 (CrmLead).
 * @param {{ key: string, number: string, name: string, phone: string, email: string,
 *   company: boolean, courses: string[], total: number, restoreUrl: string, at: string,
 *   page: string | null }} input
 * @returns {import('./integrations').CrmLead}
 */
export function abandonedLead(input) {
  const list = input.courses.join(', ')
  const quoted = input.courses.length === 1 ? `«${input.courses[0]}»` : list
  return {
    idempotencyKey: input.key,
    orderNumber: input.number,
    kind: 'abandoned',
    kindLabel: 'Брошенная корзина',
    course: list || null,
    launch: null,
    seats: null,
    contact: {
      name: input.name || 'Без имени',
      phone: input.phone,
      ...(input.email ? { email: input.email } : {}),
    },
    company: null,
    comment: null,
    subscribed: false,
    // Отметку о согласии в корзине ещё не поставили — не пишем, что она есть (28.12.2026).
    consent: null,
    source: { button: 'Корзина: вписал телефон, но не оформил', page: input.page },
    totalKzt: String(Math.max(0, Math.round(input.total))),
    details: [
      `Покупатель: ${input.company ? 'организация' : 'частное лицо'}`,
      `Написать в WhatsApp: ${whatsappLink(input.phone, whatsappGreeting(input.name, quoted))}`,
      `Корзина клиента (открыть и оформить за него): ${input.restoreUrl}`,
    ],
  }
}
