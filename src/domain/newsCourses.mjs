// @ts-check
// Курсы, о которых новость (аудит навигации 14.12.2026): новости о новых курсах заканчивались
// телефоном и без ссылки на курс. Курс считается упомянутым, если его короткое или полное название
// есть в заголовке, анонсе или тексте новости. Проверяет tests/newsCourses.test.mjs.

import { normalizeSearch } from './courseSearch.mjs'

/** Короче — слишком общие («Revit», «1С») и найдутся почти в каждой новости. */
const MIN_TITLE = 12

/**
 * @template {{ title: string, shortTitle: string }} T
 * @param {string[]} texts заголовок, анонс, текст новости (разметка допускается)
 * @param {T[]} courses
 * @param {number} [limit]
 * @returns {T[]} упомянутые курсы в порядке первого упоминания
 */
export function mentionedCourses(texts, courses, limit = 2) {
  const text = ` ${normalizeSearch(texts.join(' ').replace(/<[^>]+>/g, ' '))} `
  return courses
    .flatMap((course) => {
      const positions = [course.shortTitle, course.title]
        .map((title) => normalizeSearch(title))
        .filter((title) => title.length >= MIN_TITLE)
        .map((title) => text.indexOf(` ${title} `))
        .filter((at) => at >= 0)
      return positions.length ? [{ course, at: Math.min(...positions) }] : []
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, limit)
    .map(({ course }) => course)
}
