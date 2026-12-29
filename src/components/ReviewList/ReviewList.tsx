import { Quote } from 'lucide-react'
import Link from 'next/link'
import type { HomeReview } from '@/lib/homePage'
import { ReviewText } from '../ReviewText/ReviewText'
import styles from './ReviewList.module.css'

type Props = {
  reviews: Omit<HomeReview, 'course'>[] | HomeReview[]
  /** Под отзывом — о каком он курсе; на странице самого курса не нужно. */
  showCourse: boolean
  /** Карточки проявляются при прокрутке (главная). */
  reveal?: boolean
}

/**
 * Отзывы карточками одного размера в ряду (владелец, 29.12.2026): автор, текст до шести строк и курс
 * начинаются на одной высоте у всех соседей. Одна сетка на весь сайт: главная, «Отзывы», тренер, курс.
 * Отзывы не правим по смыслу.
 */
export function ReviewList({ reviews, showCourse, reveal = false }: Props) {
  return (
    <ul className={styles.list}>
      {reviews.map((review) => {
        const course = showCourse && 'course' in review ? review.course : null
        return (
          <li
            key={review.id}
            className={showCourse ? styles.card : `${styles.card} ${styles.short}`}
            data-reveal={reveal ? '' : undefined}
          >
            <div className={styles.author}>
              <Quote size={24} strokeWidth={1.75} aria-hidden="true" className={styles.mark} />
              <p className={styles.who}>
                <span className={styles.name}>{review.name}</span>
                {review.role && <span className={styles.role}>{review.role}</span>}
              </p>
            </div>
            <ReviewText text={review.text} />
            {course && (
              <p className={styles.about}>
                <Link href={`/courses/${course.slug}`} className={`${styles.course} touch-zone`}>
                  {course.title}
                </Link>
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
