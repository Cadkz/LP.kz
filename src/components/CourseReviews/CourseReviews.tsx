import type { Review } from '@/lib/coursePage'
import { ButtonLink } from '../Button/Button'
import { CourseSection } from '../CourseSection/CourseSection'
import { ReviewList } from '../ReviewList/ReviewList'
import styles from './CourseReviews.module.css'

/** Сколько отзывов видно сразу; остальные — под «Показать ещё». */
const FIRST = 3

/** Отзыв курса — в общий вид карточки: должность и компания одной строкой. */
const toCard = ({ id, name, position, company, text }: Review) => ({
  id,
  name,
  role: [position, company].filter(Boolean).join(', ') || null,
  text,
})

/**
 * Отзывы слушателей этого курса: сначала кто написал, потом текст до шести строк (аудит
 * 15.12.2026); видны первые 3, остальные раскрываются без скриптов.
 */
export function CourseReviews({
  reviews,
  total,
  course,
}: {
  reviews: Review[]
  total: number
  course: string
}) {
  if (!reviews.length) return null
  const rest = reviews.slice(FIRST)
  return (
    <CourseSection
      id="reviews"
      title={`Отзывы слушателей (${total})`}
      action={
        <ButtonLink href={`/reviews?course=${course}`} variant="text">
          Все отзывы о курсе
        </ButtonLink>
      }
    >
      <ReviewList reviews={reviews.slice(0, FIRST).map(toCard)} showCourse={false} />
      {rest.length > 0 && (
        <details className={styles.more}>
          <summary className={styles.toggle}>Показать ещё {rest.length}</summary>
          <ReviewList reviews={rest.map(toCard)} showCourse={false} />
        </details>
      )}
    </CourseSection>
  )
}
