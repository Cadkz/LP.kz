import Link from 'next/link'
import styles from './SchedulePrograms.module.css'

type Props = {
  programs: { slug: string; title: string; count: number }[]
  /** Выбранная программа; null — «Все программы». */
  selected: string | null
}

/**
 * Выбор программы над расписанием списком (аудит навигации 14.12.2026): «Все программы» и
 * программы, у которых есть группы, с их числом. Обычные ссылки, программа — в адресе, месяц при
 * смене программы сбрасывается. На телефоне строка листается вбок, от 640 px переносится.
 */
export function SchedulePrograms({ programs, selected }: Props) {
  if (programs.length < 2) return null
  const chips = [
    { key: 'all', href: '/schedule', label: 'Все программы', count: null, active: !selected },
    ...programs.map((p) => ({
      key: p.slug,
      href: `/schedule?program=${p.slug}`,
      label: p.title,
      count: p.count,
      active: selected === p.slug,
    })),
  ]
  return (
    <nav className={styles.programs} aria-label="Программа">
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
              {chip.count !== null && <span className={styles.count}>{chip.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
