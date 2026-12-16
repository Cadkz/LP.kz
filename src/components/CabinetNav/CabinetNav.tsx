import { BookOpen } from 'lucide-react'
import Link from 'next/link'
import { CabinetExit } from '../CabinetExit/CabinetExit'
import styles from './CabinetNav.module.css'

export type CabinetSection = 'courses'

const TABS = [{ key: 'courses', href: '/cabinet', label: 'Мои курсы', Icon: BookOpen }] as const

/** Разделы кабинета, почта входа и «Выйти» (у сотрудника в просмотре кнопки выхода нет). */
export function CabinetNav({
  active,
  email,
  exit,
}: {
  active: CabinetSection
  email: string | null
  exit: boolean
}) {
  return (
    <div className={styles.bar}>
      <nav className={styles.tabs} aria-label="Разделы кабинета">
        {TABS.map(({ key, href, label, Icon }) => (
          <Link
            key={key}
            href={href}
            className={`${styles.tab} ${active === key ? styles.active : ''}`}
            aria-current={active === key ? 'page' : undefined}
          >
            <Icon size={20} strokeWidth={1.75} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>
      <div className={styles.who}>
        {email && <span className={styles.email}>{email}</span>}
        {exit && <CabinetExit />}
      </div>
    </div>
  )
}
