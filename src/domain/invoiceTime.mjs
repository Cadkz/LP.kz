// @ts-check
// Когда придёт счёт Kaspi (аудит 25.12.2026, № 31): счёт выставляет человек в рабочее время центра,
// поэтому говорим день и час прямо в способе оплаты. «Вечером в пятницу: место за мной или нет?»
// Чистые функции — проверяет tests/invoiceTime.test.mjs.

import { dayText } from './courseSchedule.mjs'
import { addDays, daysOff, weekday } from './lessonDays.mjs'

/** Заказ пришёл позже, чем за столько минут до закрытия, — счёт уже завтра. */
const LAST_CALL = 60

/** @typedef {{ days: number[], open: number, close: number }} WorkHours  минуты от полуночи */

/** @type {WorkHours} */
const DEFAULT = { days: [1, 2, 3, 4, 5], open: 9 * 60, close: 18 * 60 }

const NAMES = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

/**
 * Часы работы из «Контактов» («Пн–Пт, 9:00–18:00») → дни и время. Не разобрали — будни, 9–18.
 * @param {string | null | undefined} text
 * @returns {WorkHours}
 */
export function workHours(text) {
  const source = (text ?? '').toLowerCase()
  const time = /(\d{1,2})[:.](\d{2})\s*[–—-]\s*(\d{1,2})[:.](\d{2})/.exec(source)
  if (!time) return DEFAULT
  const [, h1, m1, h2, m2] = time.map(Number)
  const open = (h1 ?? 9) * 60 + (m1 ?? 0)
  const close = (h2 ?? 18) * 60 + (m2 ?? 0)
  if (close <= open) return DEFAULT
  const span = /(пн|вт|ср|чт|пт|сб|вс)\s*[–—-]\s*(пн|вт|ср|чт|пт|сб|вс)/.exec(source)
  const from = NAMES.indexOf(span?.[1] ?? 'пн') + 1
  const to = NAMES.indexOf(span?.[2] ?? 'пт') + 1
  const days = NAMES.map((_, i) => i + 1).filter((day) => day >= from && day <= to)
  return { days: days.length ? days : DEFAULT.days, open, close }
}

const clock = (/** @type {number} */ minutes) =>
  `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`

const ON_DAY = [
  '',
  'в понедельник',
  'во вторник',
  'в среду',
  'в четверг',
  'в пятницу',
  'в субботу',
  'в воскресенье',
]

/**
 * «сегодня до 18:00», «сегодня после 9:00», «в понедельник, 28 декабря, после 9:00» — по времени
 * Астаны, с учётом выходных и праздников Казахстана.
 * @param {Date} now
 * @param {string | null | undefined} hours часы работы из «Контактов»
 */
export function invoiceTime(now, hours) {
  const { days, open, close } = workHours(hours)
  const local = new Date(now.getTime() + 5 * 3_600_000)
  const today = local.toISOString().slice(0, 10)
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes()
  const off = daysOff(today, addDays(today, 30))
  const works = (/** @type {string} */ day) => days.includes(weekday(day)) && !off.has(day)
  if (works(today) && minutes < open) return `сегодня после ${clock(open)}`
  if (works(today) && minutes <= close - LAST_CALL) return `сегодня до ${clock(close)}`
  let day = addDays(today, 1)
  for (let i = 0; i < 30 && !works(day); i += 1) day = addDays(day, 1)
  return `${ON_DAY[weekday(day)]}, ${dayText(day, today)}, после ${clock(open)}`
}

/**
 * Последний день доплаты — день перед стартом (аудит 25.12.2026, № 30): «10 января 2027». Старт сегодня
 * или прошёл — null.
 * @param {string | null} start ГГГГ-ММ-ДД
 * @param {string} today ГГГГ-ММ-ДД
 */
export function lastPayDay(start, today) {
  if (!start) return null
  const day = addDays(start.slice(0, 10), -1)
  return day < today ? null : dayText(day, today)
}

/**
 * Дата доплаты для всего заказа — одна и та же в корзине, на странице оплаты, в письмах и в кабинете
 * (аудит 28.12.2026, № 3). У курсов разные старты (или последний день прошёл) — null: дата тогда своя у
 * каждого курса. Есть курсы с остатком по брони — считаем только их.
 * @param {{ start: string | null, rest?: number | null }[]} lines
 * @param {string} today ГГГГ-ММ-ДД
 */
export function payUntil(lines, today) {
  const owed = lines.some((line) => line.rest) ? lines.filter((line) => line.rest) : lines
  const days = new Set(owed.map((line) => lastPayDay(line.start, today)))
  return days.size === 1 ? ([...days][0] ?? null) : null
}

/** «не позже 10 января 2027» или «до старта», если общей даты нет. @param {string | null} until */
export const untilText = (until) => (until ? `не позже ${until}` : 'до старта')
