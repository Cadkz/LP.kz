// @ts-check
// Правила личного кабинета ученика (этап 8, 16.12.2026): кто что видит и до какого дня. Чистые
// функции: правила в одном месте, тесты рядом. Доступ считается в момент открытия страницы по
// текущему состоянию заказа — отменили оплату, и доступ закрыт сразу, без отдельных отметок.

import { parseLessonTime } from './eventCalendar.mjs'
import { placeHeld } from './orderMoney.mjs'

/** @typedef {'soon' | 'running' | 'past' | 'cancelled'} GroupPhase */
/**
 * @typedef {'ok' | 'booked' | 'expired' | 'refunded' | 'unpaid' | 'blocked'} AccessState
 *   ok — всё открыто; booked — бронь: курс и дни занятий видны, ссылки Zoom и записи закрыты; expired — срок вышел,
 *   остался сертификат; refunded — деньги вернули после окончания курса: уроки закрыты, выданный
 *   сертификат остаётся; unpaid — заказ не оплачен, отменён или деньги вернули; blocked — доступ
 *   закрыл сотрудник.
 */

/** Как подписано состояние в админке. */
export const ACCESS_LABELS = /** @type {Record<AccessState, string>} */ ({
  ok: 'Доступ открыт',
  booked: 'Бронь: Zoom и записи закрыты до полной оплаты',
  expired: 'Срок вышел: остался сертификат',
  refunded: 'Деньги вернули: уроки закрыты, сертификат остался',
  unpaid: 'Закрыт: оплаты нет или деньги вернули',
  blocked: 'Закрыт сотрудником',
})

const LESSON_DEFAULT_MIN = 120
/** Занятие часто идёт дольше: ссылку Zoom держим ещё полчаса после конца. */
const LESSON_GRACE_MIN = 30
const ASTANA_OFFSET_MS = 5 * 3600_000

/** Почта для сравнения: без пробелов, строчными. @param {unknown} value */
export const normalizeEmail = (value) =>
  typeof value === 'string' ? value.trim().toLowerCase() : ''

const EMAIL = /^[^\s@<>(),;:"[\]\\]+@[^\s@<>(),;:"[\]\\]+\.[^\s@<>(),;:"[\]\\]{2,}$/

/** Похоже на почту. @param {string} value */
export const isEmail = (value) => value.length <= 254 && EMAIL.test(value)

/** Тот же день через год; 29 февраля → 28 февраля. @param {string} day ГГГГ-ММ-ДД */
export function yearLater(day) {
  const next = `${Number(day.slice(0, 4)) + 1}${day.slice(4)}`
  return next.endsWith('-02-29') ? next.replace('-02-29', '-02-28') : next
}

/**
 * Последний день доступа: вписан сотрудником, иначе год со дня окончания курса.
 * @param {string | null | undefined} own ГГГГ-ММ-ДД
 * @param {string | null | undefined} courseEnd ГГГГ-ММ-ДД
 */
export const accessLastDay = (own, courseEnd) => own || (courseEnd ? yearLater(courseEnd) : null)

/**
 * @typedef {object} MemberRule
 * @property {'order' | 'manual'} source   откуда ученик: из заказа или добавлен сотрудником
 * @property {boolean} blocked             доступ закрыт сотрудником
 * @property {string | null} until         последний день доступа, ГГГГ-ММ-ДД
 * @property {string | null} [end]        последний день курса, ГГГГ-ММ-ДД
 * @property {{ received?: number | null, leftToPay?: number | null, moneyState?: string | null }
 *   | null} order                         заказ, который дал доступ; null — удалён
 */

/**
 * Что открыто ученику группы сегодня.
 * @param {MemberRule} member
 * @param {string} today ГГГГ-ММ-ДД по Астане
 * @returns {AccessState}
 */
export function memberAccess(member, today) {
  if (member.blocked) return 'blocked'
  if (member.source !== 'manual' && !(member.order && placeHeld(member.order))) {
    const passed = Boolean(member.end) && today >= (member.end ?? '')
    return passed && member.order?.moneyState === 'refunded' ? 'refunded' : 'unpaid'
  }
  if (member.until && today > member.until) return 'expired'
  if (member.source !== 'manual' && (member.order?.leftToPay ?? 0) > 0) return 'booked'
  return 'ok'
}

/** Доступ от большего к меньшему: в одной группе человек может быть дважды (заказ и вручную). */
const ORDER = /** @type {AccessState[]} */ ([
  'ok',
  'booked',
  'expired',
  'refunded',
  'unpaid',
  'blocked',
])

/**
 * Лучший из доступов одного человека в группе. Закрыл сотрудник — действует только на ту запись,
 * у которой он это отметил.
 * @template {{ access: AccessState }} T
 * @param {T[]} members
 * @returns {T | null}
 */
export const bestAccess = (members) =>
  [...members].sort((a, b) => ORDER.indexOf(a.access) - ORDER.indexOf(b.access))[0] ?? null

/** Курс виден ученику в кабинете. @param {AccessState} access */
export const seesCourse = (access) => access !== 'unpaid' && access !== 'blocked'

/** Начало и конец занятия (время расписания — по Астане). */
function lessonRange(/** @type {string} */ day, /** @type {string | null | undefined} */ time) {
  const midnight = Date.parse(`${day}T00:00:00.000Z`) - ASTANA_OFFSET_MS
  const parsed = parseLessonTime(time)
  if (!parsed) return { start: midnight, end: midnight + 24 * 3600_000 }
  const end = parsed.end ?? parsed.start + LESSON_DEFAULT_MIN
  return { start: midnight + parsed.start * 60_000, end: midnight + end * 60_000 }
}

/**
 * Что стоит на месте ссылки у урока: до занятия — Zoom, после — запись.
 * @typedef {'zoom' | 'zoom-wait' | 'zoom-locked' | 'place' | 'recording' | 'recording-locked' | 'recording-wait'
 *   | 'done'} LessonSlot
 * @param {{ date: string | null, time: string | null, zoom: boolean, recording: boolean,
 *   offline: boolean }} lesson
 * @param {AccessState} access
 * @param {number} now
 * @returns {LessonSlot}
 */
export function lessonSlot(lesson, access, now) {
  const times = lesson.date ? lessonRange(lesson.date, lesson.time) : null
  const started = times ? now >= times.start : false
  const over = times ? now >= times.end + (lesson.recording ? 0 : LESSON_GRACE_MIN * 60_000) : false
  // Запись вписали, не дожидаясь конца (занятие закончилось раньше) — показываем её.
  if (over || (started && lesson.recording) || (!times && lesson.recording)) {
    if (lesson.recording) return access === 'ok' ? 'recording' : 'recording-locked'
    return lesson.offline ? 'done' : 'recording-wait'
  }
  if (lesson.offline && !lesson.zoom) return 'place'
  // Бронь — ещё не оплата курса: ссылка на занятие откроется, когда внесут остаток (23.12.2026).
  if (access === 'booked') return 'zoom-locked'
  return lesson.zoom ? 'zoom' : 'zoom-wait'
}

/** Занятие уже прошло (для «ближайшее занятие»). */
export const lessonOver = (
  /** @type {{ date: string | null, time: string | null }} */ lesson,
  /** @type {number} */ now,
) => (lesson.date ? now >= lessonRange(lesson.date, lesson.time).end : false)

/**
 * Идёт, скоро или прошёл.
 * @param {{ start: string, end: string, cancelled: boolean }} group
 * @param {string} today
 * @returns {GroupPhase}
 */
export function groupPhase(group, today) {
  if (group.end < today) return 'past'
  if (group.cancelled) return 'cancelled'
  return group.start > today ? 'soon' : 'running'
}

/** Адрес ссылки, которую можно отдать ученику: только http(s). @param {unknown} value */
export function safeLink(value) {
  const text = typeof value === 'string' ? value.trim() : ''
  if (!text) return null
  try {
    const url = new URL(text)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}
