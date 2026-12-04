import type { LaunchItem } from '@/lib/catalog'
import { CourseNoDate } from '../CourseNoDate/CourseNoDate'
import { CourseSection } from '../CourseSection/CourseSection'
import { EmptyState } from '../EmptyState/EmptyState'
import { LaunchList } from '../LaunchList/LaunchList'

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
        <EmptyState text="Дат пока нет. Курс проводим для корпоративных групп от 5 человек — оставьте заявку, и менеджер подберёт даты." />
      )}
    </CourseSection>
  )
}
