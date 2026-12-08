import { Quote } from 'lucide-react'
import Link from 'next/link'
import type { HomeReview } from '@/lib/homePage'
import styles from './ReviewList.module.css'

/** Сколько отзывов видно сразу; остальные — под «Показать ещё» (без скриптов). */
const FIRST = 12

function ReviewCard({ review, showCourse }: { review: HomeReview; showCourse: boolean }) {
  return (
    <li className={styles.card}>
      <Quote size={24} strokeWidth={1.75} aria-hidden="true" className={styles.mark} />
      <blockquote className={styles.text}>{review.text}</blockquote>
      <div className={styles.author}>
        <span className={styles.name}>{review.name}</span>
        {review.role && <span className={styles.role}>{review.role}</span>}
        {showCourse && review.course && (
          <Link href={`/courses/${review.course.slug}`} className={styles.course}>
            Курс «{review.course.title}»
          </Link>
        )}
      </div>
    </li>
  )
}

/**
 * Отзывы целиком, без обрезки: телефон — одна колонка, от 960 px — две колонки «кирпичами»
 * (отзывы разной длины не оставляют дыр). Выбран курс — его название в карточке не повторяем.
 */
export function ReviewList({
  reviews,
  showCourse,
}: {
  reviews: HomeReview[]
  showCourse: boolean
}) {
  const rest = reviews.slice(FIRST)
  return (
    <>
      <ul className={styles.list}>
        {reviews.slice(0, FIRST).map((review) => (
          <ReviewCard key={review.id} review={review} showCourse={showCourse} />
        ))}
      </ul>
      {rest.length > 0 && (
        <details className={styles.more}>
          <summary className={styles.toggle}>Показать ещё {rest.length}</summary>
          <ul className={styles.list}>
            {rest.map((review) => (
              <ReviewCard key={review.id} review={review} showCourse={showCourse} />
            ))}
          </ul>
        </details>
      )}
    </>
  )
}
