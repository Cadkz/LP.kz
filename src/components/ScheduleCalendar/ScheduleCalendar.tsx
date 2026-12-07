import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { monthGrid, monthTitle, shiftMonth } from '@/domain/calendar.mjs'
import type { LaunchItem } from '@/lib/catalog'
import styles from './ScheduleCalendar.module.css'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

type Props = {
  month: string
  launches: LaunchItem[]
  today: string
  hasPrev: boolean
  hasNext: boolean
}

/**
 * Календарь расписания своим кодом (AGENTS.md): месяц с понедельника, в дне — старты курсов.
 * На телефоне — список только тех дней, когда что-то стартует. Месяцы листаются ссылками.
 */
export function ScheduleCalendar({ month, launches, today, hasPrev, hasNext }: Props) {
  const byDay = new Map<string, LaunchItem[]>()
  for (const launch of launches)
    byDay.set(launch.start, [...(byDay.get(launch.start) ?? []), launch])
  const link = (to: string) => `/schedule?view=calendar&month=${to}`
  const cells = monthGrid(month).flat()
  return (
    <section className={styles.calendar} aria-labelledby="calendar-month">
      <div className={styles.head}>
        <h2 id="calendar-month">{monthTitle(month)}</h2>
        <div className={styles.nav}>
          {hasPrev && (
            <Link
              href={link(shiftMonth(month, -1))}
              className={styles.arrow}
              aria-label="Предыдущий месяц"
            >
              <ChevronLeft size={20} strokeWidth={1.75} aria-hidden />
            </Link>
          )}
          {hasNext && (
            <Link
              href={link(shiftMonth(month, 1))}
              className={styles.arrow}
              aria-label="Следующий месяц"
            >
              <ChevronRight size={20} strokeWidth={1.75} aria-hidden />
            </Link>
          )}
        </div>
      </div>
      <div className={styles.weekdays} aria-hidden>
        {WEEKDAYS.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
      <ol className={styles.grid}>
        {cells.map((day, index) => {
          if (!day)
            // biome-ignore lint/suspicious/noArrayIndexKey: пустые клетки до и после месяца не переставляются
            return <li key={`x${index}`} className={styles.outside} aria-hidden />
          const starts = byDay.get(day) ?? []
          const weekday = WEEKDAYS[index % 7]
          const cls = [styles.cell, !starts.length && styles.quiet, day === today && styles.today]
          return (
            <li key={day} className={cls.filter(Boolean).join(' ')}>
              <span className={styles.date}>
                {Number(day.slice(8))}
                <span className={styles.weekday}>{weekday}</span>
              </span>
              {starts.length > 0 && (
                <ul className={styles.starts}>
                  {starts.map((launch) => (
                    <li key={launch.id}>
                      <Link
                        href={launch.course ? `/courses/${launch.course.slug}` : '/courses'}
                        className={`${styles.start} ${launch.state === 'reserve' ? styles.reserve : ''}`}
                      >
                        {launch.course?.shortTitle ?? 'Курс'}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ol>
      {launches.length === 0 && <p className={styles.empty}>В этом месяце стартов нет.</p>}
    </section>
  )
}
