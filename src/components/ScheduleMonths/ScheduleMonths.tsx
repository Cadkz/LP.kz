import Link from 'next/link'
import { monthTitle } from '@/domain/calendar.mjs'
import styles from './ScheduleMonths.module.css'

type Props = {
  months: { key: string; count: number }[]
  /** Выбранный месяц; null — «Все месяцы». */
  selected: string | null
  /** Выбранная программа — остаётся в адресах месяцев. */
  program?: string | null
}

/**
 * Выбор месяца над расписанием списком (мобильный аудит 08.12.2026): «Все» и месяцы со
 * стартами, у каждого — сколько групп. Обычные ссылки, месяц — в адресе. На телефоне строка
 * листается вбок, от 640 px переносится.
 */
export function ScheduleMonths({ months, selected, program }: Props) {
  if (months.length < 2) return null
  const tail = program ? `&program=${program}` : ''
  const year = months[0]?.key.slice(0, 4)
  const total = months.reduce((sum, m) => sum + m.count, 0)
  const chips = [
    {
      key: 'all',
      href: `/schedule?month=all${tail}`,
      label: 'Все',
      count: total,
      active: !selected,
    },
    ...months.map((m) => {
      const [name] = monthTitle(m.key).split(' ')
      return {
        key: m.key,
        href: `/schedule?month=${m.key}${tail}`,
        label: m.key.startsWith(year ?? '') ? name : monthTitle(m.key),
        count: m.count,
        active: selected === m.key,
      }
    }),
  ]
  return (
    <nav className={styles.months} aria-label="Месяц старта">
      <ul className={styles.list}>
        {chips.map((chip) => (
          <li key={chip.key}>
            <Link
              href={chip.href}
              scroll={false}
              className={chip.active ? `${styles.chip} ${styles.active}` : styles.chip}
              aria-current={chip.active ? 'page' : undefined}
            >
              {chip.label}
              <span className={styles.count}>{chip.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
