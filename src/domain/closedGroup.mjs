// @ts-check
// Записаться не на что, но группа была (аудит 28.12.2026, № 19): заполнена или отменена. Раньше курс
// отвечал «Дату ещё не назначили». Чистые функции — проверяет tests/closedGroup.test.mjs.

import { periodText } from './courseSchedule.mjs'
import { seatsLeft } from './launchOffer.mjs'
import { dateToDay, saleState } from './launchSync.mjs'

/**
 * @typedef {{ start?: string | null, end?: string | null, status?: string | null,
 *   missing?: boolean | null, earlySale?: boolean | null, seatsFree?: number | null }} LaunchDoc
 * @typedef {{ kind: 'full' | 'cancelled', periods: string[] }} ClosedGroup
 */

/** Больше дат в одну фразу не ставим. */
const PERIODS_MAX = 3

/**
 * Почему на курс нельзя записаться: группы заполнены или отменены. Есть открытая группа или резерв, или
 * групп просто не было — null. Строка, пропавшая из таблицы, — не отмена. Есть и заполненная, и
 * отменённая — говорим о заполненной: она состоится.
 * @param {LaunchDoc[]} launches группы одного курса
 * @param {string} today ГГГГ-ММ-ДД по Астане
 * @returns {ClosedGroup | null}
 */
export function closedGroup(launches, today) {
  /** @type {LaunchDoc[]} */
  const full = []
  /** @type {LaunchDoc[]} */
  const cancelled = []
  for (const launch of launches) {
    const state = saleState(launch, today)
    if (state === 'reserve') return null
    if (state === 'sale') {
      if (seatsLeft(launch.seatsFree) !== 0) return null
      full.push(launch)
    } else if (launch.status === 'cancelled' && !launch.missing && dateToDay(launch.start) >= today)
      cancelled.push(launch)
  }
  const list = full.length ? full : cancelled
  if (!list.length) return null
  return {
    kind: full.length ? 'full' : 'cancelled',
    periods: list
      .map((launch) => ({ start: dateToDay(launch.start), end: dateToDay(launch.end) }))
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, PERIODS_MAX)
      .map((span) => periodText(/** @type {never} */ (span), today)),
  }
}

/** «9 марта», «9 марта и 4 мая». @param {string[]} list */
const join = (list) =>
  list.length > 1 ? `${list.slice(0, -1).join(', ')} и ${list.at(-1)}` : (list[0] ?? '')

/** «Группа 9–20 марта заполнена», «Группу 9–20 марта отменили». @param {ClosedGroup} closed */
export function closedTitle({ kind, periods }) {
  const many = periods.length > 1
  if (kind === 'full')
    return `${many ? 'Группы' : 'Группа'} ${join(periods)} ${many ? 'заполнены' : 'заполнена'}`
  return `${many ? 'Группы' : 'Группу'} ${join(periods)} отменили`
}
