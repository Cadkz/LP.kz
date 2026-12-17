import Link from 'next/link'
import type { CourseCard as Card } from '@/lib/catalog'
import { ButtonLink } from '../Button/Button'
import { CourseCard } from '../CourseCard/CourseCard'
import styles from './NewsAside.module.css'

type Props = {
  /** Курсы, о которых новость (mentionedCourses). */
  courses: Card[]
  /** Ближайшие старты — когда новость не о курсе. */
  nearest: Card[]
}

/**
 * Колонка справа от текста новости (18.12.2026): курс, о котором она, — карточкой с датой и ценой;
 * новость не о курсе — ближайшие старты строками. Из новости всегда есть куда пойти дальше.
 */
export function NewsAside({ courses, nearest }: Props) {
  if (!courses.length && !nearest.length) return null
  return (
    <aside className={styles.aside} aria-labelledby="news-aside">
      <h2 id="news-aside" className={styles.title}>
        {courses.length > 1
          ? 'Курсы из новости'
          : courses.length
            ? 'Курс из новости'
            : 'Ближайшие старты'}
      </h2>
      {courses.length ? (
        <ul className={styles.cards}>
          {courses.map((course) => (
            <CourseCard key={course.id} course={course} variant="row" />
          ))}
        </ul>
      ) : (
        <>
          <ul className={styles.list}>
            {nearest.map((course) => (
              <li key={course.id}>
                <Link href={`/courses/${course.slug}`} className={styles.start}>
                  <span className={styles.period}>{course.next?.period}</span>
                  <span className={styles.name}>{course.shortTitle}</span>
                </Link>
              </li>
            ))}
          </ul>
          <ButtonLink href="/schedule" variant="outline">
            Всё расписание
          </ButtonLink>
        </>
      )}
    </aside>
  )
}
