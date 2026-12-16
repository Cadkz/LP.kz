import type { CourseView } from '@/lib/cabinet/data'
import { ButtonLink } from '../Button/Button'
import { CabinetCourseCard } from '../CabinetCourseCard/CabinetCourseCard'
import { EmptyState } from '../EmptyState/EmptyState'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetCourses.module.css'

const SECTIONS = [
  { id: 'running', title: 'Идут сейчас', phases: ['running'] },
  { id: 'soon', title: 'Скоро начнутся', phases: ['soon', 'cancelled'] },
  { id: 'past', title: 'Прошли', phases: ['past'] },
]

/** «Мои курсы»: идут, скоро, прошли (последние прошедшие — сверху). */
export function CabinetCourses({ courses, orders }: { courses: CourseView[]; orders: boolean }) {
  return (
    <>
      <PageIntro title="Мои курсы" />
      {courses.length === 0 && (
        <EmptyState
          text="Курсов пока нет. Они появятся здесь сами, когда придёт оплата. Если вы уже оплатили курс, а его нет, позвоните нам: проверим, на какую почту он записан."
          actions={
            <>
              {orders ? (
                <ButtonLink href="/cabinet/orders">Мои заказы</ButtonLink>
              ) : (
                <ButtonLink href="/courses">Выбрать курс</ButtonLink>
              )}
              <ButtonLink href="/contacts" variant="outline">
                Контакты
              </ButtonLink>
            </>
          }
        />
      )}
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
