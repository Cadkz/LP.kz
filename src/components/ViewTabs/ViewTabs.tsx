import { CalendarDays, List } from 'lucide-react'
import Link from 'next/link'
import styles from './ViewTabs.module.css'

/** Переключатель «Списком / Календарём» у расписания: обычные ссылки, вид — в адресе. */
export function ViewTabs({ view }: { view: 'list' | 'calendar' }) {
  const tabs = [
    { key: 'list', href: '/schedule', label: 'Списком', Icon: List },
    { key: 'calendar', href: '/schedule?view=calendar', label: 'Календарём', Icon: CalendarDays },
  ] as const
  return (
    <nav className={styles.tabs} aria-label="Вид расписания">
      {tabs.map(({ key, href, label, Icon }) => (
        <Link
          key={key}
          href={href}
          className={`${styles.tab} ${view === key ? styles.active : ''}`}
          aria-current={view === key ? 'page' : undefined}
        >
          <Icon size={16} strokeWidth={1.75} aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  )
}
