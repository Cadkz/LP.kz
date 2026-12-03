// @ts-check
// Календарь расписания (своим кодом, AGENTS.md): сетка месяца с понедельника, месяцы по-русски.

const MONTHS = [
  'Январь',
  'Февраль',
  'Март',
  'Апрель',
  'Май',
  'Июнь',
  'Июль',
  'Август',
  'Сентябрь',
  'Октябрь',
  'Ноябрь',
  'Декабрь',
]

/** «2027-01» → «Январь 2027». */
export function monthTitle(/** @type {string} */ month) {
  const [year, number] = month.split('-').map(Number)
  return `${MONTHS[(number ?? 1) - 1] ?? ''} ${year}`
}

/** Месяц ГГГГ-ММ со сдвигом: ('2026-12', 1) → '2027-01'. */
export function shiftMonth(/** @type {string} */ month, /** @type {number} */ by) {
  const [year, number] = month.split('-').map(Number)
  const date = new Date(Date.UTC(year ?? 1970, (number ?? 1) - 1 + by, 1))
  return date.toISOString().slice(0, 7)
}

/**
 * Недели месяца с понедельника: день ГГГГ-ММ-ДД или null для клеток вне месяца.
 * @param {string} month ГГГГ-ММ
 * @returns {(string | null)[][]}
 */
export function monthGrid(month) {
  const [year, number] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year ?? 1970, (number ?? 1) - 1, 1))
  const days = new Date(Date.UTC(year ?? 1970, number ?? 1, 0)).getUTCDate()
  const lead = (first.getUTCDay() + 6) % 7
  /** @type {(string | null)[]} */
  const cells = Array.from({ length: lead }, () => null)
  for (let day = 1; day <= days; day++) cells.push(`${month}-${String(day).padStart(2, '0')}`)
  while (cells.length % 7) cells.push(null)
  /** @type {(string | null)[][]} */
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

/** Месяц из адреса (?month=2027-01) или null. */
export function parseMonth(/** @type {unknown} */ value) {
  return typeof value === 'string' && /^20\d\d-(0[1-9]|1[0-2])$/.test(value) ? value : null
}
