import Link from 'next/link'
import type { HomeReview } from '@/lib/homePage'
import { ReviewText } from '../ReviewText/ReviewText'
import styles from './ReviewList.module.css'

function ReviewCard({ review, showCourse }: { review: HomeReview; showCourse: boolean }) {
  return (
    <li className={styles.card}>
      <p className={styles.author}>
        <span className={styles.name}>{review.name}</span>
        {review.role && <span className={styles.role}>{review.role}</span>}
      </p>
      <ReviewText text={review.text} />
      {showCourse && review.course && (
        <Link href={`/courses/${review.course.slug}`} className={`${styles.course} touch-zone`}>
          {review.course.title}
        </Link>
      )}
    </li>
  )
}

/**
 * Отзывы колонками-«кирпичами» (1 / 2 / 3): сначала кто написал, потом текст до шести строк,
 * внизу — курс. Выбран один курс — его название в карточке не повторяем.
 */
export function ReviewList({
  reviews,
  showCourse,
}: {
  reviews: HomeReview[]
  showCourse: boolean
}) {
  return (
    <ul className={styles.list}>
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} showCourse={showCourse} />
      ))}
    </ul>
  )
}
