import type { CourseCard as Card } from '@/lib/catalog'
import { CardSlider } from '../CardSlider/CardSlider'
import { CourseCard } from '../CourseCard/CourseCard'
import styles from './CourseSimilar.module.css'

/** «Похожие курсы» внизу страницы курса: до трёх карточек той же программы или темы;
 * на телефоне — лентой (мобильный аудит 08.12.2026). */
export function CourseSimilar({ courses }: { courses: Card[] }) {
  if (!courses.length) return null
  return (
    <section className={styles.section} aria-labelledby="similar">
      <h2 id="similar" className={styles.title}>
        Похожие курсы
      </h2>
      <CardSlider variant="courses">
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} variant="strip" />
        ))}
      </CardSlider>
    </section>
  )
}
