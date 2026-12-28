// @ts-check
// «Похожие курсы» внизу страницы курса: та же программа (ПО) или та же тема. Чистая функция
// без базы — её проверяет tests/similarCourses.test.mjs.

import { sharesTheme } from './courseThemes.mjs'

/**
 * @typedef {{ id: number, title: string, topics: number[], software: number[],
 *   next: { start: string, state: string } | null }} SimilarCandidate
 */

/** Сколько карточек показывать. */
export const SIMILAR_LIMIT = 3

/** Общих элементов в двух списках ID. */
const shared = (/** @type {number[]} */ a, /** @type {number[]} */ b) =>
  a.filter((id) => b.includes(id)).length

/**
 * Похожие курсы: общая программа весит больше общей темы (Revit → другие курсы Revit, потом
 * остальные BIM). Среди курсов программы первыми — про то же самое (sharesTheme, аудит 28.12.2026):
 * у «Revit для архитектора» — архитектура, а не электрика. При равенстве — сначала с ближайшим стартом (идёт набор, затем резерв, по
 * дате), потом по названию. Курсы без общей программы и темы не попадают.
 * @template {SimilarCandidate} T
 * @param {T} course
 * @param {T[]} all
 * @param {number} [limit]
 * @returns {T[]}
 */
export function similarCourses(course, all, limit = SIMILAR_LIMIT) {
  const rank = (/** @type {T} */ item) =>
    shared(course.software, item.software) * 10 +
    shared(course.topics, item.topics) +
    (shared(course.software, item.software) && sharesTheme(course.title, item.title) ? 5 : 0)
  const launchRank = (/** @type {T} */ item) =>
    item.next ? (item.next.state === 'sale' ? 0 : 1) : 2
  return all
    .filter((item) => item.id !== course.id)
    .map((item) => ({ item, score: rank(item) }))
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        launchRank(a.item) - launchRank(b.item) ||
        (a.item.next?.start ?? '').localeCompare(b.item.next?.start ?? '') ||
        a.item.title.localeCompare(b.item.title, 'ru'),
    )
    .slice(0, limit)
    .map(({ item }) => item)
}
