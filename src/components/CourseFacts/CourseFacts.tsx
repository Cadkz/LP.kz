import { Award, Clock, MessageSquareText } from 'lucide-react'
import Link from 'next/link'
import { durationText } from '@/domain/duration.mjs'
import { courseReviewsText } from '@/domain/reviewsCount.mjs'
import type { CourseCard } from '@/lib/catalog'
import styles from './CourseFacts.module.css'

/**
 * Факты курса: длительность, документ и отзывы (№ 11: свои отзывы — ниже на странице, без своих —
 * страница «Отзывы»). Даты и формат — в карточке записи: формат бывает разным у
 * разных групп (аудит 25.12.2026, № 3).
 */
export function CourseFacts({
  card,
  certificate,
  reviews,
}: {
  card: CourseCard
  /** autodesk — международный сертификат Autodesk, center — сертификат центра. */
  certificate: 'autodesk' | 'center' | null
  /** own — отзывы об этом курсе, total — все отзывы на сайте. */
  reviews: { own: number; total: number }
}) {
  const reviewsNote = courseReviewsText(reviews.total, reviews.own)
  const facts = [
    card.duration ? { icon: Clock, text: durationText(card.duration) } : null,
    certificate
      ? { icon: Award, text: certificate === 'autodesk' ? 'Сертификат Autodesk' : 'Сертификат' }
      : null,
  ].flatMap((fact) => (fact ? [fact] : []))
  return (
    <ul className={styles.facts} aria-label="Коротко о курсе">
      {facts.map(({ icon: Icon, text }) => (
        <li key={text} className={styles.fact}>
          <Icon size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
          {text}
        </li>
      ))}
      {reviewsNote && (
        <li className={styles.fact}>
          <MessageSquareText size={20} strokeWidth={1.75} aria-hidden className={styles.icon} />
          <Link
            href={reviews.own > 0 ? '#reviews' : '/reviews'}
            className={`${styles.link} touch-zone`}
          >
            {reviewsNote}
          </Link>
        </li>
      )}
    </ul>
  )
}
