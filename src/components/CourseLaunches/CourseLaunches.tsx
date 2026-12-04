import type { LaunchItem } from '@/lib/catalog'
import { CourseNoDate } from '../CourseNoDate/CourseNoDate'
import { CourseSection } from '../CourseSection/CourseSection'
import { LaunchList } from '../LaunchList/LaunchList'
import styles from './CourseLaunches.module.css'

/** «Ближайшие запуски» курса и под ними «Не подходит дата?». Дат нет — про корпоративную группу. */
export function CourseLaunches({
  launches,
  course,
  whatsapp,
}: {
  launches: LaunchItem[]
  course: string
  whatsapp: string | null
}) {
  return (
    <CourseSection id="launches" title="Ближайшие запуски">
      {launches.length ? (
        <>
          <LaunchList launches={launches} showCourse={false} />
          <CourseNoDate course={course} whatsapp={whatsapp} />
        </>
      ) : (
        <p className={styles.empty}>
          Дат пока нет. Курс проводим для корпоративных групп от 5 человек — оставьте заявку, и
          менеджер подберёт даты.
        </p>
      )}
    </CourseSection>
  )
}
