import type { CourseView } from '@/lib/cabinet/data'
import { CabinetCourseCard } from '../CabinetCourseCard/CabinetCourseCard'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetCourses.module.css'

const SECTIONS = [
  { id: 'running', title: 'Идут сейчас', phases: ['running'] },
  { id: 'soon', title: 'Скоро начнутся', phases: ['soon', 'cancelled'] },
  { id: 'past', title: 'Прошли', phases: ['past'] },
]

/** «Мои курсы»: идут, скоро, прошли (последние прошедшие — сверху). Курсов нет — CabinetWelcome. */
export function CabinetCourses({ courses }: { courses: CourseView[] }) {
  return (
    <>
      <PageIntro title="Мои курсы" />
      <div className={styles.sections}>
        {SECTIONS.map(({ id, title, phases }) => {
          const own = courses.filter((course) => phases.includes(course.phase))
          if (!own.length) return null
          if (id === 'past') own.reverse()
          return (
            <section key={id} aria-labelledby={id}>
              <h2 id={id} className={styles.heading}>
                {title}
              </h2>
              <ul className={styles.list}>
                {own.map((course) => (
                  <CabinetCourseCard key={course.id} course={course} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </>
  )
}
