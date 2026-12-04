import type { CourseCard as Card } from '@/lib/catalog'
import { CardGrid } from '../CardGrid/CardGrid'
import { CourseCard } from '../CourseCard/CourseCard'
import styles from './CourseSimilar.module.css'

/** «Похожие курсы» внизу страницы курса: до трёх карточек той же программы или темы. */
export function CourseSimilar({ courses }: { courses: Card[] }) {
  if (!courses.length) return null
  return (
    <section className={styles.section} aria-labelledby="similar">
      <h2 id="similar" className={styles.title}>
        Похожие курсы
      </h2>
      <CardGrid>
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} />
        ))}
      </CardGrid>
    </section>
  )
}
