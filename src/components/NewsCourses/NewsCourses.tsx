import type { CourseCard as Card } from '@/lib/catalog'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseCard } from '../CourseCard/CourseCard'
import styles from './NewsCourses.module.css'

/**
 * Курсы, о которых новость, — карточками с ближайшим стартом в конце новости (аудит навигации
 * 14.12.2026): из новости о курсе сразу на страницу курса и запись.
 */
export function NewsCourses({ courses }: { courses: Card[] }) {
  if (!courses.length) return null
  return (
    <section className={styles.section} aria-labelledby="news-courses">
      <h2 id="news-courses" className={styles.title}>
        {courses.length > 1 ? 'Курсы из новости' : 'Курс из новости'}
      </h2>
      <CardGrid>
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} variant="row" />
        ))}
      </CardGrid>
    </section>
  )
}
