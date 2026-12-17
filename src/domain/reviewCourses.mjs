// @ts-check
// Отбор отзывов на странице «Отзывы»: программы (Revit, AutoCAD…) кнопками, курсы выбранной
// программы — списком. Больше отзывов — раньше, при равенстве — по алфавиту.

import { slugFromTitle } from './slug.mjs'

/**
 * @typedef {{ course: { slug: string; title: string } | null; program: string | null; text: string }} Item
 * @typedef {{ slug: string; title: string; count: number }} Option
 */

/**
 * @param {({ slug: string; title: string } | null)[]} values
 * @returns {Option[]}
 */
function tally(values) {
  /** @type {Map<string, Option>} */
  const found = new Map()
  for (const value of values) {
    if (!value) continue
    const known = found.get(value.slug)
    if (known) known.count += 1
    else found.set(value.slug, { ...value, count: 1 })
  }
  return [...found.values()].sort(
    (a, b) => b.count - a.count || a.title.localeCompare(b.title, 'ru'),
  )
}

/** @param {Item} review */
const program = (review) =>
  review.program ? { slug: slugFromTitle(review.program), title: review.program } : null

/**
 * Что выбрано и из чего выбирать. Курс важнее программы: ссылка «?course=…» со страницы курса сама
 * включает его программу. Незнакомое значение — как будто не выбрано.
 * @param {Item[]} reviews
 * @param {{ program?: string, course?: string }} query
 */
export function reviewFilters(reviews, query) {
  const programs = tally(reviews.map(program))
  const course = tally(reviews.map((review) => review.course)).find((c) => c.slug === query.course)
  const own = course && reviews.find((review) => review.course?.slug === course.slug)
  const wanted = own ? program(own)?.slug : query.program
  const current = programs.find((p) => p.slug === wanted) ?? null
  const scope = current
    ? reviews.filter((review) => program(review)?.slug === current.slug)
    : reviews
  return {
    programs,
    courses: tally(scope.map((review) => review.course)),
    program: current,
    course: course ?? null,
  }
}

/**
 * @template {Item} T
 * @param {T[]} reviews новые — первыми
 * @param {{ program: Option | null, course: Option | null }} filters
 * @param {'new' | 'long'} sort
 * @returns {T[]}
 */
export function pickReviews(reviews, { program: current, course }, sort) {
  const found = reviews.filter((review) =>
    course
      ? review.course?.slug === course.slug
      : !current || program(review)?.slug === current.slug,
  )
  return sort === 'long' ? found.sort((a, b) => b.text.length - a.text.length) : found
}
