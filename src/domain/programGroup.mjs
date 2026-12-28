// @ts-check
// «Ближайшая группа по этой программе» у курса без даты (аудит 25.12.2026, № 6): 81 курс из 115 был
// тупиком — ни даты, ни цены. Чистая функция — проверяет tests/programGroup.test.mjs.

import { isRecordedCourse } from './courseKind.mjs'
import { titleScore } from './courseSchedule.mjs'
import { courseThemes, sharesTheme } from './courseThemes.mjs'

/**
 * @typedef {{ id: number, title: string, level: string | null, software: number[],
 *   professions: string[], next: { start: string, state: string } | null }} GroupCandidate
 */

/** Семинар и интенсив на 1–2 дня: не замена полному курсу, и наоборот. */
const SHORT = /семинар|интенсив|экспресс/iu

/** «Генеральные планы» и «Генплан» — одно и то же. */
const sameWords = (/** @type {string} */ title) =>
  title.replace(/генеральн\S* план\S*/giu, 'генплан')

/** Насколько похожи названия: почти то же, есть общее, разное. */
const near = (/** @type {number} */ score) => (score >= 0.6 ? 0 : score >= 0.4 ? 1 : 2)

/**
 * Можно ли предложить item вместо course (аудит 28.12.2026, № 18). У курса есть тема (дороги, генплан,
 * ОВ и ВК) — только с той же темой. Общий курс программы — любой, но не продвинутый тому, кто ищет
 * «с нуля». Лучше промолчать, чем предложить чужое.
 * @param {GroupCandidate} course
 * @param {GroupCandidate} item
 */
function fits(course, item) {
  if (courseThemes(course.title).length) return sharesTheme(course.title, item.title)
  return !(course.level === 'start' && item.level === 'working')
}

/**
 * Курс той же программы (ПО) и той же темы, на группу которого можно записаться или встать в резерв.
 * Сначала — та же форма (курс или семинар), та же профессия и похожее название, потом тот же уровень,
 * открытая запись и ближайшая дата. Ничего похожего в расписании — null.
 * @template {GroupCandidate} T
 * @param {GroupCandidate} course
 * @param {T[]} all
 * @returns {T | null}
 */
export function programGroup(course, all) {
  /** @param {T} item */
  const rank = (item) => [
    SHORT.test(item.title) === SHORT.test(course.title) ? 0 : 1,
    item.professions.some((slug) => course.professions.includes(slug)) ? 0 : 1,
    near(titleScore(sameWords(course.title), sameWords(item.title))),
    !item.level || !course.level || item.level === course.level ? 0 : 1,
    item.next?.state === 'sale' ? 0 : 1,
  ]
  const [best] = all
    .filter(
      (item) =>
        item.id !== course.id &&
        item.next &&
        !isRecordedCourse(item.title) &&
        item.software.some((id) => course.software.includes(id)) &&
        fits(course, item),
    )
    .map((item) => ({ item, rank: rank(item), start: item.next?.start ?? '' }))
    .sort((a, b) => {
      const at = a.rank.findIndex((value, i) => value !== b.rank[i])
      if (at >= 0) return (a.rank[at] ?? 0) - (b.rank[at] ?? 0)
      return a.start.localeCompare(b.start)
    })
  return best?.item ?? null
}
