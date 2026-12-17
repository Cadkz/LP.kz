import { reviewCourses } from '../domain/reviewCourses.mjs'
import { type HomeReview, toReview } from './homePage'
import { COURSE_LINK_FIELDS } from './listFields'
import { cms } from './payload'

/** Больше отзывов на старом сайте не было (~100); запас, чтобы страница не стала бесконечной. */
const LIMIT = 500

/**
 * Страница «Отзывы»: все опубликованные отзывы (новые выше) и курсы, о которых они написаны.
 * Выбран курс — только его отзывы; строка курсов остаётся полной.
 */
export async function getReviewsPage(courseSlug?: string) {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'reviews',
    where: { status: { equals: 'published' } },
    sort: '-received',
    limit: LIMIT,
    depth: 1,
    populate: { courses: COURSE_LINK_FIELDS },
  })
  const all: HomeReview[] = docs.map(toReview)
  const courses = reviewCourses(all)
  const current = courses.find((course) => course.slug === courseSlug) ?? null
  return {
    total: all.length,
    courses,
    current,
    reviews: current ? all.filter((review) => review.course?.slug === current.slug) : all,
  }
}
