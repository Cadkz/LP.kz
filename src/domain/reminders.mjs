// @ts-check
// Расписание автоматических писем (GROWTH 3, 5, 6; 14.12.2026). Планировщик (/api/cron/tick)
// заходит раз в несколько минут и спрашивает здесь, что пора отправить. Всё по времени Астаны
// (UTC+5). Чистые функции — проверяются тестами.

import { parseLessonTime } from './eventCalendar.mjs'

const ASTANA_MS = 5 * 3600_000

/**
 * День и минуты по Астане.
 * @param {Date} now
 */
export function astanaClock(now) {
  const local = new Date(now.getTime() + ASTANA_MS)
  return {
    day: local.toISOString().slice(0, 10),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
  }
}

/** @param {string} day @param {number} by */
function shiftDay(day, by) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + by)).toISOString().slice(0, 10)
}

/** Накануне старта — с 8:00 до 22:00. */
const DAY_FROM = 8 * 60
const DAY_UNTIL = 22 * 60
/** В день старта — за 2 часа до начала; время не указано — с 8:00 до 12:00. */
const SOON_BEFORE = 120
const SOON_NO_TIME_UNTIL = 12 * 60

/**
 * Какие напоминания о старте курса пора отправить: «day» — накануне, «soon» — в день старта
 * незадолго до начала. Уже отправленные (`sent`) не повторяются; пропущенное «накануне» в день
 * старта не догоняем — уходит только «soon».
 * @param {{ start: string, time: string | null, sent: { day?: boolean, soon?: boolean } }} launch
 * @param {Date} now
 * @returns {('day' | 'soon')[]}
 */
export function dueReminders(launch, now) {
  const { day, minutes } = astanaClock(now)
  /** @type {('day' | 'soon')[]} */
  const due = []
  if (
    !launch.sent.day &&
    day === shiftDay(launch.start, -1) &&
    minutes >= DAY_FROM &&
    minutes < DAY_UNTIL
  )
    due.push('day')
  if (!launch.sent.soon && day === launch.start) {
    const time = parseLessonTime(launch.time)
    const soon = time
      ? minutes >= time.start - SOON_BEFORE && minutes < time.start
      : minutes >= DAY_FROM && minutes < SOON_NO_TIME_UNTIL
    if (soon) due.push('soon')
  }
  return due
}

/**
 * Напоминали ли уже об этом старте. Отметка — с датой старта: группу перенесли, и о новом дне напомним
 * снова (аудит 28.12.2026, № 41). Отметки до 28.12.2026 — без даты: считаем их, если они поставлены
 * накануне или в день этого же старта.
 * @param {Record<string, string>} marks
 * @param {number} launch
 * @param {string} start ГГГГ-ММ-ДД
 * @param {'day' | 'soon'} kind
 */
export function reminded(marks, launch, start, kind) {
  if (marks[`${launch}:${start}:${kind}`]) return true
  const old = marks[`${launch}:${kind}`]
  if (!old) return false
  const { day } = astanaClock(new Date(old))
  return day === start || day === shiftDay(start, -1)
}

/** Утренняя сводка — в 8:00 по Астане, раз в день. */
export const SUMMARY_AT_MIN = 8 * 60

/**
 * Пора ли отправить утреннюю сводку: после 8:00 и сегодня её ещё не было.
 * @param {string | null | undefined} lastDay день прошлой сводки ГГГГ-ММ-ДД
 * @param {Date} now
 */
export function summaryDue(lastDay, now) {
  const { day, minutes } = astanaClock(now)
  return minutes >= SUMMARY_AT_MIN && lastDay !== day
}

/**
 * Начало периода сводки: вчера в 8:00 по Астане (UTC-момент).
 * @param {Date} now
 */
export function summarySince(now) {
  const { day } = astanaClock(now)
  const [y, m, d] = shiftDay(day, -1).split('-').map(Number)
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 8) - ASTANA_MS)
}
