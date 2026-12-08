import { ChevronDown } from 'lucide-react'
import type { LaunchItem } from '@/lib/catalog'
import { ButtonLink } from '../Button/Button'
import { CourseNoDate } from '../CourseNoDate/CourseNoDate'
import { CourseSection } from '../CourseSection/CourseSection'
import { EmptyState } from '../EmptyState/EmptyState'
import { LaunchList } from '../LaunchList/LaunchList'
import styles from './CourseLaunches.module.css'

/**
 * «Ближайшие запуски» курса и под ними «Не подходит дата?». Видна одна ближайшая группа, на
 * которую можно записаться; остальные даты и уже идущие группы — под «Другие даты»
 * (мобильный аудит 08.12.2026: короче страница, сначала главное). Дат нет — заявка без оплаты (можно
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
  const open = launches.filter((launch) => launch.state !== 'running')
  const running = launches.filter((launch) => launch.state === 'running')
  const first = open.length ? open.slice(0, 1) : running.slice(0, 1)
  const rest = [...open.slice(1), ...(open.length ? running : running.slice(1))]
  return (
    <CourseSection id="launches" title={open.length > 1 ? 'Ближайшие запуски' : 'Ближайший запуск'}>
      {launches.length ? (
        <>
          <LaunchList launches={first} showCourse={false} />
          {rest.length > 0 && (
            <details className={styles.more}>
              <summary className={styles.summary}>
                Другие даты обучения
                <span className={styles.count}>{rest.length}</span>
                <ChevronDown size={20} strokeWidth={1.75} aria-hidden className={styles.chevron} />
              </summary>
              <LaunchList launches={rest} showCourse={false} />
            </details>
          )}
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
