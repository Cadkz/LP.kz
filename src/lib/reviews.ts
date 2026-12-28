import { cache } from 'react'
import { pickReviews, reviewFilters } from '../domain/reviewCourses.mjs'
import { getCatalog } from './catalog'
import { type HomeReview, toReview } from './homePage'
import { COURSE_LINK_FIELDS } from './listFields'
import { cms } from './payload'

/** Запас, чтобы страница не стала бесконечной: сейчас отзывов 468. */
const LIMIT = 1000

/** Отзывов на экране сразу и по каждому «Показать ещё». */
export const REVIEWS_STEP = 18

export type ReviewSort = 'new' | 'long'
export type ReviewQuery = {
  program?: string
  course?: string
  sort: ReviewSort
  show: number
}

/**
 * Страница «Отзывы»: отбор по программе, внутри неё — по курсу, порядок «сначала новые» или
 * «сначала подробные», по 18 отзывов за раз (18.12.2026: раньше — 45 кнопок курсов и все отзывы
 * сразу). Списки программ и курсов считаются по всем отзывам и от отбора не зависят.
 */
export async function getReviewsPage(query: ReviewQuery) {
  const payload = await cms()
  const [{ docs }, catalog] = await Promise.all([
    payload.find({
      collection: 'reviews',
      where: { status: { equals: 'published' } },
      sort: '-received',
      limit: LIMIT,
      depth: 1,
      populate: { courses: COURSE_LINK_FIELDS },
    }),
    getCatalog(),
  ])
  const programOf = new Map(catalog.courses.map((course) => [course.slug, course.program]))
  const all = docs.map((doc) => {
    const review: HomeReview = toReview(doc)
    return {
      ...review,
      program: review.course ? (programOf.get(review.course.slug) ?? null) : null,
    }
  })
  const filters = reviewFilters(all, query)
  const found = pickReviews(all, filters, query.sort)
  return {
    ...filters,
    sort: query.sort,
    total: all.length,
    found: found.length,
    reviews: found.slice(0, query.show),
  }
}

/** Сколько отзывов на сайте — у заголовка главной и на странице курса (аудит 25.12.2026, № 11). */
export const countReviews = cache(async () => {
  const payload = await cms()
  const { totalDocs } = await payload.count({
    collection: 'reviews',
    where: { status: { equals: 'published' } },
  })
  return totalDocs
})

/** Сколько отзывов показать на странице тренера. */
const TRAINER_REVIEWS = 6

/**
 * Отзывы о курсах, которые ведёт тренер (владелец 18.12.2026): опубликованные, новые сверху.
 * Отзыв привязан к курсу, а не к тренеру, — у курса с несколькими тренерами он может быть о другом.
 */
export async function getCoursesReviews(courseIds: number[]) {
  if (!courseIds.length) return { reviews: [], total: 0 }
  const payload = await cms()
  const { docs, totalDocs } = await payload.find({
    collection: 'reviews',
    where: { and: [{ course: { in: courseIds } }, { status: { equals: 'published' } }] },
    sort: '-received',
    limit: TRAINER_REVIEWS,
    depth: 1,
    populate: { courses: COURSE_LINK_FIELDS },
  })
  return { reviews: docs.map(toReview), total: totalDocs }
}
