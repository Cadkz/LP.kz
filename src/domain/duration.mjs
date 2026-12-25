// @ts-check
// Длительность курса одним видом (UX-аудит 25.12.2026, № 21). В админке и на старом сайте она вписана
// по-разному: «40 ак.часов», «24 ак. часа», «15 ак.ч.», «17 ч. видео, 31 урок». Цифры не меняем.
// Проверяет tests/duration.test.mjs.

import { plural } from './homeStats.mjs'

const HOURS = /^(\d+)\s*(?:академическ\S*|ак\.?)\s*ч(?:ас(?:а|ов)?)?\.*$/iu
const VIDEO = /^(\d+)\s*ч(?:ас(?:а|ов)?)?\.?\s*видео(?:\s*[,·]\s*(\d+)\s*урок(?:а|ов)?)?\.?$/iu
const UNKNOWN = /^уточняется\.?$/iu

const clean = (/** @type {string | null | undefined} */ text) => (text ?? '').trim()

/** @param {string} text */
function videoText(text) {
  const video = VIDEO.exec(text)
  if (!video) return null
  const lessons = Number(video[2])
  return [
    `${video[1]} ч видео`,
    lessons ? `${lessons} ${plural(lessons, 'урок', 'урока', 'уроков')}` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

/**
 * Полностью — страница курса, заявка, PDF, поисковики: «40 академических часов», «17 ч видео · 31 урок».
 * @param {string | null | undefined} duration
 */
export function durationText(duration) {
  const text = clean(duration)
  if (UNKNOWN.test(text)) return 'Длительность уточняется'
  const hours = Number(HOURS.exec(text)?.[1])
  if (!hours) return videoText(text) ?? text
  return `${hours} ${plural(hours, 'академический час', 'академических часа', 'академических часов')}`
}

/**
 * Коротко — карточка в каталоге: «40 ак. ч». Не указана или уточняется — null.
 * @param {string | null | undefined} duration
 */
export function durationShort(duration) {
  const text = clean(duration)
  if (!text || UNKNOWN.test(text)) return null
  const hours = HOURS.exec(text)?.[1]
  return hours ? `${hours} ак. ч` : (videoText(text) ?? text)
}
