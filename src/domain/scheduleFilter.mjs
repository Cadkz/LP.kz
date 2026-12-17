// @ts-check
// Отбор расписания (18.12.2026): время дня и формат — вдобавок к программе и месяцу. Варианты
// показываем только те, по которым есть группы, куда можно записаться. Проверяет
// tests/scheduleFilter.test.mjs.

/** С этого часа начала занятие считается вечерним — «после работы». */
const EVENING_FROM = 17

/**
 * «19:00–21:30» → evening, «09:00–12:00» → day; времени нет или оно непонятно — null.
 * @param {string | null | undefined} time
 * @returns {'evening' | 'day' | null}
 */
export function dayPart(time) {
  const hour = /(\d{1,2})[:.]\d{2}/.exec(String(time ?? ''))?.[1]
  if (hour === undefined || Number(hour) > 23) return null
  return Number(hour) >= EVENING_FROM ? 'evening' : 'day'
}

/** @typedef {{ state: string, time: string | null, format: string }} Group */

/**
 * @param {Group[]} launches
 * @param {(launch: Group) => string | null} value
 */
function tally(launches, value) {
  /** @type {Map<string, number>} */
  const counts = new Map()
  for (const launch of launches) {
    const key = launch.state === 'running' ? null : value(launch)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts].map(([key, count]) => ({ value: key, count }))
}

/**
 * @param {Group[]} launches
 * @param {unknown} param
 * @param {(launch: Group) => string | null} value
 */
function chosen(launches, param, value) {
  return typeof param === 'string' && tally(launches, value).some((o) => o.value === param)
    ? param
    : null
}

const timeOf = (/** @type {Group} */ launch) => dayPart(launch.time)
const formatOf = (/** @type {Group} */ launch) => launch.format

/**
 * Запуски по времени дня и формату из адреса. Значение, по которому групп нет, не действует.
 * @template {Group} T
 * @param {T[]} launches
 * @param {{ time?: unknown, format?: unknown }} params
 */
export function scheduleFilter(launches, params) {
  const time = chosen(launches, params.time, timeOf)
  const byTime = time ? launches.filter((l) => timeOf(l) === time) : launches
  const format = chosen(byTime, params.format, formatOf)
  const found = format ? byTime.filter((l) => formatOf(l) === format) : byTime
  return { time, format, launches: found }
}

/**
 * Варианты списков с числом групп: у каждого списка — с учётом остального отбора.
 * @template {Group} T
 * @param {T[]} launches запуски выбранной программы
 * @param {{ time: string | null, format: string | null }} value
 */
export function scheduleOptions(launches, value) {
  return {
    times: tally(
      launches.filter((l) => !value.format || formatOf(l) === value.format),
      timeOf,
    ).sort((a, b) => b.value.localeCompare(a.value)),
    formats: tally(
      launches.filter((l) => !value.time || timeOf(l) === value.time),
      formatOf,
    ).sort((a, b) => b.value.localeCompare(a.value)),
  }
}

/**
 * @typedef {{
 *   view?: 'list' | 'calendar',
 *   program?: string | null,
 *   time?: string | null,
 *   format?: string | null,
 *   month?: string | null,
 * }} ScheduleChoice
 */

/**
 * Адрес расписания с отбором: обычные значения в него не пишем.
 * @param {ScheduleChoice} choice
 */
export function scheduleHref({ view, program, time, format, month }) {
  const params = new URLSearchParams()
  if (view === 'calendar') params.set('view', view)
  if (program) params.set('program', program)
  if (time) params.set('time', time)
  if (format) params.set('format', format)
  if (month) params.set('month', month)
  const query = params.toString()
  return query ? `/schedule?${query}` : '/schedule'
}
