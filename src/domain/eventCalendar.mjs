// @ts-check
// «Добавить в календарь» (GROWTH 5, 14.12.2026): первое занятие курса — файлом .ics во вложении
// письма (Outlook, Apple, Яндекс) и ссылкой на Google Календарь. Время в расписании — по Астане
// (UTC+5), в календарь уходит в UTC, чтобы у всех показалось верно.

const ASTANA_OFFSET_MIN = 5 * 60

/**
 * Время занятия из строки расписания: «19:00–20:30», «19.00-20.30», «с 10:00 до 13:00», «10:00».
 * Нет времени — null.
 * @param {string | null | undefined} text
 * @returns {{ start: number, end: number | null } | null} минуты от полуночи по Астане
 */
export function parseLessonTime(text) {
  const found = [...String(text ?? '').matchAll(/(\d{1,2})[:.](\d{2})/g)]
    .map((m) => Number(m[1]) * 60 + Number(m[2]))
    .filter((minutes) => minutes >= 0 && minutes < 24 * 60)
  const start = found[0]
  if (start === undefined) return null
  const end = found[1] !== undefined && found[1] > start ? found[1] : null
  return { start, end }
}

/** Двухзначное число. @param {number} n */
const pad = (n) => String(n).padStart(2, '0')

/**
 * Момент по Астане → «20261215T140000Z».
 * @param {string} day ГГГГ-ММ-ДД
 * @param {number} minutes от полуночи по Астане
 */
function utcStamp(day, minutes) {
  const [y, m, d] = day.split('-').map(Number)
  const at = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1, 0, minutes - ASTANA_OFFSET_MIN))
  return `${at.getUTCFullYear()}${pad(at.getUTCMonth() + 1)}${pad(at.getUTCDate())}T${pad(at.getUTCHours())}${pad(at.getUTCMinutes())}00Z`
}

/** @param {string} day */
const dateStamp = (day) => day.replaceAll('-', '')

/** @param {string} day */
function nextDay(day) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + 1)).toISOString().slice(0, 10)
}

/**
 * @typedef {object} LessonEvent
 * @property {string} uid       постоянный ключ события (повторное письмо не создаст дубль)
 * @property {string} title
 * @property {string} day       ГГГГ-ММ-ДД первого занятия
 * @property {string | null} time строка времени из расписания
 * @property {string} details
 * @property {string} location
 */

/**
 * Начало и конец события: с временем — по часам (без конца — 2 часа), без времени — весь день.
 * @param {LessonEvent} event
 */
function eventRange(event) {
  const time = parseLessonTime(event.time)
  if (!time)
    return { allDay: true, start: dateStamp(event.day), end: dateStamp(nextDay(event.day)) }
  const end = time.end ?? time.start + 120
  return { allDay: false, start: utcStamp(event.day, time.start), end: utcStamp(event.day, end) }
}

/** Текст для .ics: экранирование и перенос длинных строк по 74 символа. @param {string} value */
const icsText = (value) =>
  value
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replace(/\r?\n/g, '\\n')

/**
 * Перенос строки .ics: не длиннее 75 байт (кириллица — 2 байта на букву), продолжение — с пробела.
 * @param {string} line
 */
function fold(line) {
  const encoder = new TextEncoder()
  const parts = []
  let current = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    const limit = parts.length ? 74 : 75
    if (size + bytes > limit) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += char
    size += bytes
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/**
 * Файл .ics с событиями (по одному на курс).
 * @param {LessonEvent[]} events
 * @param {Date} now
 */
export function icsFile(events, now) {
  const stamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '')
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//l-p.kz//Лайн-Практик//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]
  for (const event of events) {
    const range = eventRange(event)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${event.uid}`,
      `DTSTAMP:${stamp}`,
      range.allDay ? `DTSTART;VALUE=DATE:${range.start}` : `DTSTART:${range.start}`,
      range.allDay ? `DTEND;VALUE=DATE:${range.end}` : `DTEND:${range.end}`,
      `SUMMARY:${icsText(event.title)}`,
      `DESCRIPTION:${icsText(event.details)}`,
      `LOCATION:${icsText(event.location)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText(event.title)}`,
      'TRIGGER:-PT1H',
      'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return `${lines.map(fold).join('\r\n')}\r\n`
}

/**
 * Ссылка «Добавить в Google Календарь».
 * @param {LessonEvent} event
 */
export function googleCalendarLink(event) {
  const range = eventRange(event)
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${range.start}/${range.end}`,
    details: event.details,
    location: event.location,
    ctz: 'Asia/Almaty',
  })
  return `https://calendar.google.com/calendar/render?${params}`
}
