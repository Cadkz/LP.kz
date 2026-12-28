// @ts-check
// Что изменилось у группы и кто об этом ещё не знает (аудит 28.12.2026, № 40). У группы храним
// короткую историю: какой она была до каждой перемены. Человек знает группу такой, какой она была,
// когда он записался или получил последнее письмо, — сравниваем с нынешней. Вернули даты обратно —
// писать не о чем. Чистые функции, проверяет tests/launchChanges.test.mjs.

import { dateToDay } from './launchSync.mjs'

/**
 * @typedef {{ start: string, end: string, time: string, format: string, cancelled: boolean }} LaunchState
 * @typedef {LaunchState & { at: string }} LaunchChange   какой группа была до перемены и когда она случилась
 * @typedef {'move' | 'cancel' | 'restore'} ChangeKind
 */

/** Больше перемен у одной группы не бывает; старые никому не нужны. */
const KEEP = 20

/**
 * @param {{ start?: string | null, end?: string | null, time?: string | null, format?: string | null,
 *   status?: string | null }} launch
 * @returns {LaunchState}
 */
export function launchState(launch) {
  const start = dateToDay(launch.start)
  return {
    start,
    end: dateToDay(launch.end) || start,
    time: (launch.time ?? '').replace(/\s+/g, ' ').trim(),
    format: launch.format === 'offline' ? 'offline' : 'online',
    cancelled: launch.status === 'cancelled',
  }
}

/**
 * О чём написать человеку, который знает группу такой, как `known`; null — всё по-прежнему.
 * @param {LaunchState} known
 * @param {LaunchState} now
 * @returns {ChangeKind | null}
 */
export function changeKind(known, now) {
  if (now.cancelled) return known.cancelled ? null : 'cancel'
  if (known.cancelled) return 'restore'
  const same = /** @type {const} */ (['start', 'end', 'time', 'format']).every(
    (name) => known[name] === now[name],
  )
  return same ? null : 'move'
}

/** @param {unknown} value @returns {LaunchChange[]} */
export const readChanges = (value) => (Array.isArray(value) ? value : [])

/**
 * История после сохранения группы: важное не изменилось — прежняя.
 * @param {unknown} changes
 * @param {LaunchState} before
 * @param {LaunchState} after
 * @param {string} at
 */
export function addChange(changes, before, after, at) {
  const list = readChanges(changes)
  if (!before.start || !changeKind(before, after)) return list
  return [...list, { ...before, at }].slice(-KEEP)
}

/**
 * Какой человек знает группу: `since` — когда записался или о какой перемене ему уже написали.
 * @param {unknown} changes
 * @param {string} since
 * @param {LaunchState} now
 * @returns {LaunchState}
 */
export const knownState = (changes, since, now) =>
  readChanges(changes).find((change) => change.at > since) ?? now

/** Последняя перемена — по ней узнаём, что письмо именно о ней. @param {unknown} changes */
export const changeVersion = (changes) => readChanges(changes).at(-1)?.at ?? ''
