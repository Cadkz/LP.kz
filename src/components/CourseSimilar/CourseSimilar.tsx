import type { CourseCard as Card } from '@/lib/catalog'
import { CardSlider } from '../CardSlider/CardSlider'
import { CourseCard } from '../CourseCard/CourseCard'
import styles from './CourseSimilar.module.css'

/** «Похожие курсы» внизу страницы курса: до трёх карточек той же программы или темы;
 * на телефоне — лентой (мобильный аудит 08.12.2026). */
export function CourseSimilar({
  courses,
  difference,
}: {
  courses: Card[]
  /** «Чем отличается» сам этот курс — чтобы было с чем сравнить. */
  difference: string | null
}) {
  if (!courses.length) return null
  return (
    <section className={styles.section} aria-labelledby="similar">
      <h2 id="similar" className={styles.title}>
        Похожие курсы
      </h2>
      {difference && (
        <p className={styles.own}>
          <strong>Чем отличается этот курс:</strong> {difference}
        </p>
      )}
      <CardSlider variant="courses">
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} variant="strip" />
        ))}
      </CardSlider>
    </section>
  )
}
