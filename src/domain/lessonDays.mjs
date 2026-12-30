// @ts-check
// Дни занятий группы (личный кабинет, 16.12.2026). В таблице «Расписание курсов» есть дата начала,
// дата окончания и число занятий, но нет самих дней: восстанавливаем их, чтобы сотрудник не
// вписывал уроки руками. Чистые функции без базы.

/**
 * Праздники Казахстана с постоянной датой (ММ-ДД). День Конституции с 2027 года — 15 марта, 30 августа
 * больше не праздник (закон № 306-VIII от 11.06.2026). Курбан айт плавающий — его здесь нет (в 2027 году
 * это воскресенье, 16 мая).
 */
const HOLIDAYS = new Set([
  '01-01',
  '01-02',
  '01-07',
  '03-08',
  '03-15',
  '03-21',
  '03-22',
  '03-23',
  '05-01',
  '05-07',
  '05-09',
  '07-06',
  '10-25',
  '12-16',
])

/**
 * Привычные расписания по дням недели (1 — понедельник), если занятия не каждый будний день.
 * Четырёх дней в неделю здесь нет: такие сходятся случайно, когда продлили праздники.
 */
const PATTERNS = [[1, 3, 5], [2, 4], [1, 3], [2, 4, 6], [1, 4], [2, 5], [3, 5], [6, 7], [6], [7]]

/** @param {string} day ГГГГ-ММ-ДД @param {number} by */
export function addDays(day, by) {
  const at = new Date(`${day}T12:00:00.000Z`)
  at.setUTCDate(at.getUTCDate() + by)
  return at.toISOString().slice(0, 10)
}

/** День недели, 1 — понедельник, 7 — воскресенье. @param {string} day */
export const weekday = (day) => new Date(`${day}T12:00:00.000Z`).getUTCDay() || 7

/** @param {string} start @param {string} end */
function range(start, end) {
  /** @type {string[]} */
  const days = []
  // Курс длиннее года — опечатка в дате: дальше не считаем.
  for (let day = start; day <= end && days.length < 400; day = addDays(day, 1)) days.push(day)
  return days
}

/** 15 марта — праздник только с 2027 года. @param {string} day */
const isHoliday = (day) => HOLIDAYS.has(day.slice(5)) && day !== '2026-03-15'

/**
 * Нерабочие дни промежутка: праздники и переносы с выходных на ближайшие рабочие дни.
 * @param {string} start @param {string} end
 */
export function daysOff(start, end) {
  /** @type {Set<string>} */
  const off = new Set()
  let carry = 0
  // С запасом неделя назад: праздник выходного дня перед курсом мог перенестись на его начало.
  for (const day of range(addDays(start, -7), end)) {
    const holiday = isHoliday(day)
    const weekend = weekday(day) > 5
    if (holiday) off.add(day)
    // Рождество (7 января) на рабочий день не переносят.
    if (holiday && weekend && !day.endsWith('01-07')) carry += 1
    else if (!holiday && !weekend && carry > 0) {
      off.add(day)
      carry -= 1
    }
  }
  return off
}

/**
 * Дни занятий по датам запуска. `sure: false` — число занятий не сошлось ни с одним обычным
 * расписанием, даты поставлены приблизительно и сотрудник их проверяет.
 * @param {{ start: string, end?: string | null, days?: number | null }} launch
 * @returns {{ days: string[], sure: boolean }}
 */
export function lessonDays({ start, end, days }) {
  if (!start) return { days: [], sure: false }
  const last = end && end >= start ? end : null
  if (!last) {
    if (!days || days === 1) return { days: [start], sure: days === 1 }
    // Даты окончания нет: подряд по будням, без праздников.
    const off = daysOff(start, addDays(start, days * 3))
    const all = range(start, addDays(start, days * 3)).filter(
      (day) => day === start || (weekday(day) < 6 && !off.has(day)),
    )
    return { days: all.slice(0, days), sure: false }
  }
  const all = range(start, last)
  const work = all.filter((day) => weekday(day) < 6)
  if (!days) return { days: work.length ? work : all, sure: false }
  if (work.length === days) return { days: work, sure: true }
  const off = daysOff(start, last)
  const open = work.filter((day) => !off.has(day))
  if (open.length === days) return { days: open, sure: true }
  // Занятия через день, по выходным и так далее: подходит расписание, где сошлись и первый день,
  // и последний, и число занятий.
  for (const pattern of PATTERNS)
    for (const skip of [false, true]) {
      const list = all.filter((day) => pattern.includes(weekday(day)) && !(skip && off.has(day)))
      if (list.length === days && list[0] === start && list.at(-1) === last)
        return { days: list, sure: true }
    }
  if (all.length === days) return { days: all, sure: true }
  return {
    days: nearest(open.length >= days ? open : work.length >= days ? work : all, days, off),
    sure: false,
  }
}

const WEEKDAYS = ['', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс']

/**
 * Дни недели группы словами для посетителя (аудит 25.12.2026, № 8): «по будням», «пн, ср, пт», «по
 * выходным». Только когда дни точно выходят из таблицы (`sure`); иначе null — на сайте ничего не
 * пишем, не угадываем. Занятие одно — день недели и так виден у даты старта.
 * @param {{ start: string, end?: string | null, days?: number | null }} launch
 * @returns {string | null}
 */
export function lessonWeekdays(launch) {
  const { days, sure } = lessonDays(launch)
  if (!sure || days.length < 2) return null
  const used = [...new Set(days.map(weekday))].sort((a, b) => a - b)
  if (used.length === 7) return 'каждый день'
  // Курс дольше недели, а дня недели нет только из-за праздников (в марте 2027 года — оба понедельника).
  const off = daysOff(launch.start, launch.end ?? launch.start)
  const work = range(launch.start, launch.end ?? launch.start).filter((day) => weekday(day) <= 5)
  const daily = work.length > 5 && work.filter((day) => !off.has(day)).join() === days.join()
  if (daily || used.join() === '1,2,3,4,5') return 'по будням'
  if (used.join() === '6,7') return 'по выходным'
  return used.map((day) => WEEKDAYS[day]).join(', ')
}

/**
 * Лишние дни убираем сначала рядом с праздниками (их часто продлевают), потом с конца, но
 * последний день курса оставляем. Дней меньше, чем занятий, — сколько есть.
 * @param {string[]} list @param {number} count @param {Set<string>} off
 */
function nearest(list, count, off) {
  const days = [...list]
  while (days.length > count) {
    const near = days.findIndex(
      (day, i) => i > 0 && i < days.length - 1 && off.has(addDays(day, -1)),
    )
    days.splice(near > 0 ? near : Math.max(days.length - 2, 1), 1)
  }
  return days
}

/**
 * @typedef {{ id?: string | null, date?: string | null, title?: string | null, zoom?: string | null,
 *   recording?: string | null }} LessonRow
 */

/**
 * Уроки по новым дням: названия, ссылки и записи остаются у урока с тем же порядковым номером.
 * Лишние уроки убираются, только если в них ничего не вписано.
 * @param {LessonRow[]} rows
 * @param {string[]} days
 * @returns {LessonRow[]}
 */
export function refreshLessons(rows, days) {
  const next = days.map((date, i) => ({ ...(rows[i] ?? {}), date }))
  const extra = rows.slice(days.length).filter((row) => row.title || row.zoom || row.recording)
  return [...next, ...extra]
}
