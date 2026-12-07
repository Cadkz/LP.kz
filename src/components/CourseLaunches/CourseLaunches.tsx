import type { LaunchItem } from '@/lib/catalog'
import { ButtonLink } from '../Button/Button'
import { CourseNoDate } from '../CourseNoDate/CourseNoDate'
import { CourseSection } from '../CourseSection/CourseSection'
import { EmptyState } from '../EmptyState/EmptyState'
import { LaunchList } from '../LaunchList/LaunchList'

/**
 * «Ближайшие запуски» курса и под ними «Не подходит дата?». Дат нет — заявка без оплаты (можно
 * на одного человека, как в «Условиях»), а для компании от 5 человек — своя группа.
 */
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
        <EmptyState
          text="Дат пока нет. Оставьте заявку без оплаты — можно и на одного человека: менеджер сообщит, когда наберётся группа. Для компании от 5 человек соберём отдельную группу в удобные даты."
          actions={
            <>
              {whatsapp && (
                <ButtonLink href={whatsapp} variant="outline" size="sm" external>
                  Спросить в WhatsApp
                </ButtonLink>
              )}
              <ButtonLink
                href={`/request?kind=corporate&course=${course}`}
                variant="outline"
                size="sm"
              >
                Группа для компании
              </ButtonLink>
            </>
          }
        />
      )}
    </CourseSection>
  )
}
