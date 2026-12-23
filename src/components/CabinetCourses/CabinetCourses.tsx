import type { CourseView, LessonView } from '@/lib/cabinet/data'
import { CabinetCourseRow } from '../CabinetCourseRow/CabinetCourseRow'
import { CabinetNextLesson } from '../CabinetNextLesson/CabinetNextLesson'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetCourses.module.css'

const SECTIONS = [
  { id: 'running', title: 'Идут сейчас', phases: ['running'] },
  { id: 'soon', title: 'Предстоящие курсы', phases: ['soon', 'cancelled'] },
  { id: 'past', title: 'Прошли', phases: ['past'] },
]

type Upcoming = CourseView & { next: LessonView }

/** Курс с самым ранним ближайшим занятием (у отменённых занятий нет). */
function nearest(courses: CourseView[]) {
  const ahead = courses.filter(
    (course): course is Upcoming => course.phase !== 'cancelled' && course.next !== null,
  )
  return ahead.sort((a, b) => (a.next.date ?? '').localeCompare(b.next.date ?? ''))[0] ?? null
}

/**
 * «Мои курсы» (18.12.2026): сверху — ближайшее занятие крупно, ниже курсы строками: идут, скоро,
 * прошли (последние прошедшие — сверху). Курсов нет — CabinetWelcome.
 */
export function CabinetCourses({ courses }: { courses: CourseView[] }) {
  const next = nearest(courses)
  return (
    <>
      <PageIntro title="Мои курсы" />
      {courses.length > 0 && (
        <div className={styles.sections}>
          {next && <CabinetNextLesson course={next} />}
          {SECTIONS.map(({ id, title, phases }) => {
            // Ближайший курс уже стоит карточкой сверху — в предстоящих его не повторяем.
            const own = courses.filter(
              (course) =>
                phases.includes(course.phase) && !(id === 'soon' && course.id === next?.id),
            )
            if (!own.length) return null
            if (id === 'past') own.reverse()
            return (
              <section key={id} aria-labelledby={id}>
                <h2 id={id} className={styles.heading}>
                  {title}
                </h2>
                <ul className={styles.list}>
                  {own.map((course) => (
                    <CabinetCourseRow
                      key={course.id}
                      course={course}
                      featured={course.id === next?.id}
                    />
                  ))}
                </ul>
              </section>
            )
          })}
        </div>
      )}
    </>
  )
}
