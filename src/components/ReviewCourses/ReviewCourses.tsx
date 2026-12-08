import Link from 'next/link'
import styles from './ReviewCourses.module.css'

type Course = { slug: string; title: string; count: number }

/**
 * Курсы, о которых есть отзывы, строкой-«чипами» (как темы каталога): «Все отзывы» и курсы
 * по числу отзывов. Выбранный курс стоит сразу после «Все» — на телефоне строка листается вбок.
 */
export function ReviewCourses({
  courses,
  current,
  total,
}: {
  courses: Course[]
  current: string | null
  total: number
}) {
  if (courses.length < 2) return null
  const ordered = [
    ...courses.filter((c) => c.slug === current),
    ...courses.filter((c) => c.slug !== current),
  ]
  return (
    <nav aria-label="Отзывы по курсам" className={styles.wrap}>
      <ul className={styles.list}>
        <li>
          <Link
            href="/reviews"
            className={styles.chip}
            aria-current={current ? undefined : 'page'}
            scroll={false}
          >
            Все отзывы <span className={styles.count}>{total}</span>
          </Link>
        </li>
        {ordered.map((course) => (
          <li key={course.slug}>
            <Link
              href={`/reviews?course=${course.slug}`}
              className={styles.chip}
              aria-current={course.slug === current ? 'page' : undefined}
              scroll={false}
            >
              {course.title} <span className={styles.count}>{course.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
