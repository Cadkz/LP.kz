import { Quote } from 'lucide-react'
import Link from 'next/link'
import type { HomeReview } from '@/lib/homePage'
import styles from './HomeReviews.module.css'

/**
 * Отзывы слушателей на главной: текст (до 6 строк), кто написал и о каком курсе — ссылкой на курс.
 * Выбор — в админке «Главная страница», иначе последние. Отзывы не правим по смыслу.
 */
export function HomeReviews({ reviews }: { reviews: HomeReview[] }) {
  return (
    <ul className={styles.grid}>
      {reviews.map((review) => (
        <li key={review.id} className={styles.card} data-reveal="">
          <Quote size={24} strokeWidth={1.75} aria-hidden="true" className={styles.mark} />
          <blockquote className={styles.text}>{review.text}</blockquote>
          <div className={styles.author}>
            <span className={styles.name}>{review.name}</span>
            {review.role && <span className={styles.role}>{review.role}</span>}
            {review.course && (
              <Link href={`/courses/${review.course.slug}#reviews`} className={styles.course}>
                {review.course.title}
              </Link>
            )}
          </div>
        </li>
      ))}
    </ul>
  )
}
