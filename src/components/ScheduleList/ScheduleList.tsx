import { monthTitle } from '@/domain/calendar.mjs'
import type { LaunchItem } from '@/lib/catalog'
import { LaunchList } from '../LaunchList/LaunchList'
import styles from './ScheduleList.module.css'

/** Расписание списком: месяцы старта, в каждом — запуски по дате. */
export function ScheduleList({ months }: { months: Map<string, LaunchItem[]> }) {
  return (
    <div className={styles.months}>
      {[...months.entries()].map(([key, list]) => (
        <section key={key} className={styles.month} aria-labelledby={`m-${key}`}>
          <h2 id={`m-${key}`}>{monthTitle(key)}</h2>
          <LaunchList launches={list} />
        </section>
      ))}
    </div>
  )
}
