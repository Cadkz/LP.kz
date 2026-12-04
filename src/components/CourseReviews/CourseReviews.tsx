import type { Review } from '@/lib/coursePage'
import { CourseSection } from '../CourseSection/CourseSection'
import styles from './CourseReviews.module.css'

/** Сколько отзывов видно сразу; остальные — под «Показать ещё». */
const FIRST = 4

function ReviewCard({ review }: { review: Review }) {
  const role = [review.position, review.company].filter(Boolean).join(', ')
  return (
    <li className={styles.card}>
      <blockquote className={styles.text}>{review.text}</blockquote>
      <p className={styles.author}>
        <span className={styles.name}>{review.name}</span>
        {role && <span className={styles.role}>{role}</span>}
      </p>
    </li>
  )
}

/** Отзывы слушателей этого курса: первые 4 карточками, остальные раскрываются без скриптов. */
export function CourseReviews({ reviews, total }: { reviews: Review[]; total: number }) {
  if (!reviews.length) return null
  const rest = reviews.slice(FIRST)
  return (
    <CourseSection id="reviews" title={`Отзывы слушателей (${total})`}>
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
