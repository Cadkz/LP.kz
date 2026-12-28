import { Quote } from 'lucide-react'
import Link from 'next/link'
import type { HomeReview } from '@/lib/homePage'
import { ReviewText } from '../ReviewText/ReviewText'
import styles from './HomeReviews.module.css'

/**
 * Отзывы слушателей на главной: кто написал, текст до 6 строк с «Читать полностью» (аудит
 * 15.12.2026) и о каком курсе — ссылкой на курс.
 * Выбор — в админке «Главная страница», иначе последние. Отзывы не правим по смыслу.
 */
export function HomeReviews({ reviews }: { reviews: HomeReview[] }) {
  return (
    <ul className={styles.grid}>
      {reviews.map((review) => (
        <li key={review.id} className={styles.card} data-reveal="">
          <div className={styles.author}>
            <Quote size={24} strokeWidth={1.75} aria-hidden="true" className={styles.mark} />
            <span className={styles.who}>
              <span className={styles.name}>{review.name}</span>
              {review.role && <span className={styles.role}>{review.role}</span>}
            </span>
          </div>
          <ReviewText text={review.text} />
          {review.course && (
            <Link
              href={`/courses/${review.course.slug}#reviews`}
              className={`${styles.course} touch-zone`}
            >
              {review.course.title}
            </Link>
          )}
        </li>
      ))}
    </ul>
  )
}
