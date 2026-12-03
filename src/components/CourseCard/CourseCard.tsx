import Link from 'next/link'
import { type CourseCard as Card, FORMAT_LABELS } from '@/lib/catalog'
import { formatKzt } from '@/lib/format'
import { StateBadge } from '../StateBadge/StateBadge'
import styles from './CourseCard.module.css'

/**
 * Карточка курса в каталоге и на главной: название, коротко, длительность и формат, ближайший
 * старт со статусом и цена. Вся карточка — не ссылка: внутри ссылка-название (доступнее).
 */
export function CourseCard({ course }: { course: Card }) {
  const href = `/courses/${course.slug}`
  return (
    <li className={styles.card}>
      <h3 className={styles.title}>
        <Link href={href}>{course.title}</Link>
      </h3>
      {course.summary && <p className={styles.summary}>{course.summary}</p>}
      <ul className={styles.meta}>
        {course.duration && <li>{course.duration}</li>}
        {course.formats.map((format) => (
          <li key={format}>{FORMAT_LABELS[format]}</li>
        ))}
      </ul>
      <div className={styles.foot}>
        <div className={styles.next}>
          {course.next ? (
            <>
              <span>Старт {course.next.period}</span>
              <StateBadge state={course.next.state} />
            </>
          ) : (
            <StateBadge state="corporate" />
          )}
        </div>
        {course.price && course.action !== 'corporate' && (
          <span className={styles.price}>{formatKzt(course.price)}</span>
        )}
      </div>
    </li>
  )
}
