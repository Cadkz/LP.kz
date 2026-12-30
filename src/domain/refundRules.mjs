// @ts-check
// Правила возврата (решение владельца, 30.12.2026): отказ за 5 рабочих дней до старта или раньше — вернём
// всё, вместе с бронью; позже, но до старта — на выбор клиента перенос или возврат за вычетом 20 % полной
// цены курса, но не больше, чем он внёс. Одни слова для корзины, страницы оплаты, писем, поиска, Лайни и
// админки. Заказы, оформленные раньше, живут по прежним правилам. Проверяет tests/refundRules.test.mjs.

import { dayText } from './courseSchedule.mjs'
import { addDays, daysOff, weekday } from './lessonDays.mjs'

/** Сколько процентов полной цены курса удерживаем при поздней отмене. */
export const LATE_FEE = 20

/** С какого дня действуют рабочие дни и удержание. */
const NEW_RULES_FROM = '2026-12-30'

const format = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const kzt = (/** @type {number} */ value) => `${format.format(value)} ₸`

/** «5 рабочих дней», «1 рабочего дня» — после «за» и «меньше». @param {number} n @param {'for' | 'less'} [use] */
export function workdaysText(n, use = 'for') {
  const last = n % 10
  const tens = n % 100
  if (last === 1 && tens !== 11) return `${n} ${use === 'less' ? 'рабочего дня' : 'рабочий день'}`
  if (use === 'for' && last >= 2 && last <= 4 && (tens < 12 || tens > 14)) return `${n} рабочих дня`
  return `${n} рабочих дней`
}

/**
 * Последний день, когда вернём всё: отсчитываем рабочие дни назад от старта, сам старт не считаем.
 * @param {string} start ГГГГ-ММ-ДД
 * @param {number} days
 */
export function refundUntil(start, days) {
  const off = daysOff(addDays(start, -days * 2 - 30), start)
  let day = start
  for (let left = days; left > 0; ) {
    day = addDays(day, -1)
    if (weekday(day) <= 5 && !off.has(day)) left -= 1
  }
  return day
}

/** 20 % полной цены: вниз до тенге, чтобы не взять лишнего. @param {number} price */
export const lateFee = (price) => Math.floor((price * LATE_FEE) / 100)

/**
 * По каким правилам живёт заказ: по версии текста, с которым согласились при оформлении
 * («lp-order-2026-12-30»). Версии нет или она старше — прежние правила.
 * @param {string | null | undefined} version
 */
export const newRefundRules = (version) =>
  (/\d{4}-\d{2}-\d{2}/.exec(version ?? '')?.[0] ?? '') >= NEW_RULES_FROM

/**
 * @typedef {object} RefundCourse
 * @property {string} title
 * @property {string} start   ГГГГ-ММ-ДД
 * @property {number} price   полная цена за все места, ₸
 */

const CANCELLED_BY_US = 'Если курс отменим мы — вернём всё или перенесём, как вам удобнее.'

/**
 * Что будет, если клиент передумает: до какого дня вернём всё и сколько удержим позже. Курсов несколько —
 * дни и суммы у каждого свои. `paid` — сколько платят (или заплатили); меньше удержания — говорим прямо,
 * что деньги не вернутся, а доплачивать не нужно.
 * @param {{ courses: RefundCourse[], days: number, paid: number, booking: boolean, today: string }} input
 * @returns {string[]} абзацы; платить не за что — пусто
 */
export function refundTerms({ courses, days, paid, booking, today }) {
  if (!courses.length) return []
  const rows = courses.map((course) => {
    const until = refundUntil(course.start, days)
    return { ...course, until, late: until < today, fee: lateFee(course.price) }
  })
  const one = rows.length === 1 ? rows[0] : null
  const fee = one ? ` (это ${kzt(one.fee)})` : ''
  const choice = `перенос на ближайшую такую же группу или возврат за вычетом ${LATE_FEE} % цены курса${fee}`
  const nothingBack = booking && rows.every((row) => row.fee > 0) && paid <= sumFee(rows)
  const kept = nothingBack
    ? `Бронь при таком возврате не вернётся: она ${paid < sumFee(rows) ? 'меньше этой суммы' : 'равна этой сумме'}. Доплачивать не нужно.`
    : null
  const free = one
    ? one.late
      ? null
      : `До ${dayText(one.until, today)} включительно вернём всё${booking ? ', вместе с бронью' : ', что вы оплатили'}.`
    : [
        'Вернём всё, если откажетесь вовремя:',
        rows
          .map((row) =>
            row.late
              ? `«${row.title}» — срок уже прошёл`
              : `«${row.title}» — до ${dayText(row.until, today)} включительно`,
          )
          .join('; '),
      ].join(' ') + '.'
  const later = one?.late
    ? `До старта меньше ${workdaysText(days, 'less')}, поэтому при отказе — на ваш выбор: ${choice}.`
    : `Позже, до старта, — на ваш выбор: ${choice}.`
  return [free, later, kept, CANCELLED_BY_US].filter((text) => text !== null)
}

/**
 * То же коротко — над кнопкой оплаты: до какого дня вернём всё и сколько теряет клиент позже. Полные
 * условия (`refundTerms`) раскрываются рядом.
 * @param {{ courses: RefundCourse[], days: number, paid: number, booking: boolean, today: string }} input
 * @returns {string | null}
 */
export function refundBrief({ courses, days, paid, booking, today }) {
  if (!courses.length) return null
  const fee = courses.reduce((total, course) => total + lateFee(course.price), 0)
  const later =
    booking && fee > 0 && paid <= fee
      ? 'перенос, бронь не вернётся'
      : `перенос или возврат за вычетом ${LATE_FEE} %${courses.length === 1 ? ` (удержим ${kzt(fee)})` : ' цены курса'}`
  const untils = courses.map((course) => refundUntil(course.start, days))
  if (untils.every((until) => until < today)) return `При отказе — ${later}.`
  if (untils.some((until) => until !== untils[0]))
    return `Вернём всё, если откажетесь вовремя: у каждого курса свой срок. Позже — ${later}.`
  return `До ${dayText(untils[0] ?? today, today)} включительно вернём всё. Позже — ${later}.`
}

const sumFee = (/** @type {{ fee: number }[]} */ rows) =>
  rows.reduce((total, row) => total + row.fee, 0)

/** Правило одной строкой — поиск и Лайни. @param {number} days */
export const refundShort = (days) =>
  `Откажетесь за ${workdaysText(days)} до старта или раньше — вернём всё, вместе с бронью. Позже — перенос или возврат за вычетом ${LATE_FEE} % цены курса`

/**
 * Подсказка менеджеру: сколько вернуть, если клиент отказался сегодня сам.
 * @param {RefundCourse & { days: number, paid: number, today: string, version: string | null | undefined }} input
 */
export function refundHint({ title, start, price, days, paid, today, version }) {
  const course = `«${title}»`
  if (!newRefundRules(version))
    return `${course}: заказ оформлен по прежним правилам. За 5 календарных дней до старта — вернуть всё; позже — перенос или возврат за вычетом фактических расходов, 20 % не удерживаем.`
  if (today >= start)
    return `${course}: курс уже начался. Вернуть деньги за непроведённые занятия за вычетом фактических расходов, расчёт отправить клиенту.`
  const until = refundUntil(start, days)
  if (today <= until) return `${course}: до ${dayText(until, today)} включительно — вернуть всё.`
  const fee = Math.min(lateFee(price), paid)
  const back = paid - fee
  return `${course}: до старта меньше ${workdaysText(days, 'less')}. Клиент выбирает: перенос или возврат за вычетом ${LATE_FEE} % цены (${kzt(lateFee(price))}). ${
    back > 0
      ? `Оплачено ${kzt(paid)} — удержать ${kzt(fee)}, вернуть ${kzt(back)}.`
      : `Оплачено ${kzt(paid)} — это не больше удержания, возвращать нечего и доплаты не просить. Клиент выбрал отказ — нажмите «Заказ не состоялся».`
  }`
}

/**
 * Абзац для писем и страницы оплаты по сохранённому заказу; старые заказы — только ссылка на правила.
 * @param {{ version: string | null | undefined, courses: RefundCourse[], days: number, paid: number,
 *   booking: boolean, today: string }} input
 */
export function orderRefundTerms({ version, courses, ...rest }) {
  if (!newRefundRules(version)) return []
  return refundTerms({
    ...rest,
    courses: courses.filter((course) => course.start > rest.today && course.price > 0),
  })
}
