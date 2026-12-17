import { ChevronLeft, ChevronRight } from 'lucide-react'
import Link from 'next/link'
import { monthGrid, monthTitle, shiftMonth } from '@/domain/calendar.mjs'
import { plural } from '@/domain/homeStats.mjs'
import type { LaunchItem } from '@/lib/catalog'
import type { Photo } from '@/lib/trainers'
import { ScheduleGroups } from '../ScheduleGroups/ScheduleGroups'
import styles from './ScheduleCalendar.module.css'

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const DATE = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' })

type Props = {
  month: string
  launches: LaunchItem[]
  today: string
  photos: Map<string, Photo>
  /** Адреса соседних месяцев с тем же отбором; null — дальше групп нет. */
  prevHref: string | null
  nextHref: string | null
}

function Arrow({ href, month, next }: { href: string | null; month: string; next?: boolean }) {
  const Icon = next ? ChevronRight : ChevronLeft
  if (!href) return null
  return (
    <Link href={href} scroll={false} className={styles.arrow} aria-label={monthTitle(month)}>
      <Icon size={20} strokeWidth={1.75} aria-hidden />
    </Link>
  )
}

/**
 * Календарь расписания своим кодом (AGENTS.md): месяц с понедельника, под ним — группы месяца с
 * ценой и записью (18.12.2026). На компьютере в дне — названия курсов; на телефоне — вся сетка
 * месяца, день со стартом выделен и ведёт к своей группе ниже.
 */
export function ScheduleCalendar({ month, launches, today, photos, prevHref, nextHref }: Props) {
  const byDay = new Map<string, LaunchItem[]>()
  for (const launch of launches)
    byDay.set(launch.start, [...(byDay.get(launch.start) ?? []), launch])
  const cells = monthGrid(month).flat()
  return (
    <section className={styles.calendar} aria-labelledby="calendar-month">
      <div className={styles.head}>
        <h2 id="calendar-month" className={styles.title}>
          {monthTitle(month)}
        </h2>
        <div className={styles.nav}>
          <Arrow href={prevHref} month={shiftMonth(month, -1)} />
          <Arrow href={nextHref} month={shiftMonth(month, 1)} next />
        </div>
      </div>
      <div>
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
            const first = starts[0]
            const number = Number(day.slice(8))
            const cls = [
              styles.cell,
              first && styles.start,
              day < today && styles.past,
              day === today && styles.today,
            ]
            return (
              <li key={day} className={cls.filter(Boolean).join(' ')}>
                <span className={first ? `${styles.date} ${styles.wide}` : styles.date}>
                  {number}
                </span>
                {first && (
                  <>
                    <a
                      href={`#g-${first.id}`}
                      className={styles.jump}
                      aria-label={`${DATE.format(new Date(day))}: ${starts.length} ${plural(starts.length, 'старт', 'старта', 'стартов')}`}
                    >
                      {number}
                    </a>
                    <ul className={styles.starts}>
                      {starts.map((launch) => (
                        <li key={launch.id}>
                          <Link
                            href={launch.course ? `/courses/${launch.course.slug}` : '/courses'}
                            className={styles.course}
                            title={launch.course?.title}
                          >
                            {launch.course?.shortTitle ?? 'Курс'}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </li>
            )
          })}
        </ol>
      </div>
      {launches.length ? (
        <div className={styles.groups}>
          <h3 className={styles.subtitle}>Группы месяца</h3>
          <ScheduleGroups launches={launches} photos={photos} />
        </div>
      ) : (
        <p className={styles.empty}>В этом месяце стартов нет.</p>
      )}
    </section>
  )
}
