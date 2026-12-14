import { monthTitle } from '@/domain/calendar.mjs'
import { plural } from '@/domain/homeStats.mjs'
import type { LaunchItem } from '@/lib/catalog'
import { ButtonLink } from '../Button/Button'
import { LaunchList } from '../LaunchList/LaunchList'
import styles from './ScheduleList.module.css'

type Props = {
  months: Map<string, LaunchItem[]>
  /** Телефон без выбранного месяца: только ближайший месяц, остальные — кнопкой. */
  phoneFirstOnly?: boolean
  /** Сколько групп в остальных месяцах (для кнопки). */
  rest?: number
  /** Выбранная программа — остаётся в адресе кнопки «Показать все месяцы». */
  program?: string | null
}

/**
 * Расписание списком: месяцы старта, в каждом — запуски по дате. На телефоне без выбора месяца
 * виден только ближайший, ниже — «Показать все месяцы» (мобильный аудит 08.12.2026).
 */
export function ScheduleList({ months, phoneFirstOnly = false, rest = 0, program }: Props) {
  return (
    <div className={styles.months}>
      {[...months.entries()].map(([key, list], i) => (
        <section
          key={key}
          className={
            phoneFirstOnly && i > 0 ? `${styles.month} ${styles.desktopOnly}` : styles.month
          }
          aria-labelledby={`m-${key}`}
        >
          <h2 id={`m-${key}`}>{monthTitle(key)}</h2>
          <LaunchList launches={list} />
        </section>
      ))}
      {phoneFirstOnly && rest > 0 && (
        <div className={styles.more}>
          <ButtonLink
            href={`/schedule?month=all${program ? `&program=${program}` : ''}`}
            variant="outline"
            block
          >
            Показать все месяцы: ещё {rest} {plural(rest, 'группа', 'группы', 'групп')}
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
