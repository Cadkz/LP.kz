import type { Review } from '@/lib/coursePage'
import { ButtonLink } from '../Button/Button'
import { CourseSection } from '../CourseSection/CourseSection'
import { ReviewText } from '../ReviewText/ReviewText'
import styles from './CourseReviews.module.css'

/** Сколько отзывов видно сразу; остальные — под «Показать ещё». */
const FIRST = 3

function ReviewCard({ review }: { review: Review }) {
  const role = [review.position, review.company].filter(Boolean).join(', ')
  return (
    <li className={styles.card}>
      <p className={styles.author}>
        <span className={styles.name}>{review.name}</span>
        {role && <span className={styles.role}>{role}</span>}
      </p>
      <ReviewText text={review.text} />
    </li>
  )
}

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
      <ul className={styles.grid}>
        {reviews.slice(0, FIRST).map((review) => (
          <ReviewCard key={review.id} review={review} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details className={styles.more}>
          <summary className={styles.toggle}>Показать ещё {rest.length}</summary>
          <ul className={styles.grid}>
            {rest.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </ul>
        </details>
      )}
    </CourseSection>
  )
}
