// @ts-check
// Каталог тремя частями (UX-аудит 25.12.2026, № 7): 81 курс из 115 — без даты, и в одном списке с группами
// человек не понимал, куда можно записаться. Проверяет tests/catalogParts.test.mjs.

/** @typedef {'groups' | 'request' | 'recorded'} PartKey */

/**
 * Ближайшие группы → по заявке → курсы в записи. Порядок курсов внутри части не меняется, пустых
 * частей нет.
 * @template {{ next: unknown, recorded: boolean }} T
 * @param {T[]} courses
 * @returns {{ key: PartKey, courses: T[] }[]}
 */
export function catalogParts(courses) {
  const partOf = (/** @type {T} */ course) =>
    course.next ? 'groups' : course.recorded ? 'recorded' : 'request'
  return /** @type {PartKey[]} */ (['groups', 'request', 'recorded']).flatMap((key) => {
    const own = courses.filter((course) => partOf(course) === key)
    return own.length ? [{ key, courses: own }] : []
  })
}
