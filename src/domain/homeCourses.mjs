// @ts-check
// «Популярные курсы» на главной: не повторяют «Ближайшие запуски» выше. Чистая функция —
// проверяет tests/homeCourses.test.mjs.

/** Сколько карточек на главной. */
export const POPULAR_LIMIT = 6

/**
 * Только с открытой записью: резерв и курсы без даты сюда не попадают (аудит 25.12.2026, № 16).
 * Сначала отмеченные «Популярный курс», затем остальные в порядке каталога (ближайший старт,
 * потом по названию). Курсы, у которых уже есть строка в «Ближайших запусках», не берём.
 * @template {{ id: number, featured: boolean, next: { state: string } | null }} T
 * @param {T[]} courses
 * @param {Iterable<number | null>} shownIds курсы из «Ближайших запусков»
 * @param {number} [limit]
 * @returns {T[]}
 */
export function popularCourses(courses, shownIds, limit = POPULAR_LIMIT) {
  const shown = new Set(shownIds)
  const rest = courses.filter((course) => course.next?.state === 'sale' && !shown.has(course.id))
  return [...rest.filter((c) => c.featured), ...rest.filter((c) => !c.featured)].slice(0, limit)
}
