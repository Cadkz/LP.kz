import { Award, BookOpen, ReceiptText, UserRound } from 'lucide-react'
import Link from 'next/link'
import { CabinetExit } from '../CabinetExit/CabinetExit'
import styles from './CabinetNav.module.css'

export type CabinetSection = 'courses' | 'certificates' | 'orders' | 'profile'

const TABS = [
  { key: 'courses', href: '/cabinet', label: 'Мои курсы', Icon: BookOpen },
  { key: 'certificates', href: '/cabinet/certificates', label: 'Сертификаты', Icon: Award },
  { key: 'orders', href: '/cabinet/orders', label: 'Мои заказы', Icon: ReceiptText },
  { key: 'profile', href: '/cabinet/profile', label: 'Профиль', Icon: UserRound },
] as const

/** Разделы кабинета, почта входа и «Выйти» (у сотрудника в просмотре кнопки выхода нет). */
export function CabinetNav({
  active,
  email,
  exit,
  orders,
  certificates,
}: {
  active: CabinetSection | null
  email: string | null
  exit: boolean
  /** Заказы на эту почту есть: слушателю, за которого платили другие, раздел не нужен. */
  orders: boolean
  certificates: boolean
}) {
  const shown = { courses: true, certificates, orders, profile: true }
  return (
    <div className={styles.bar}>
      <nav className={styles.tabs} aria-label="Разделы кабинета">
        {TABS.filter(({ key }) => shown[key]).map(({ key, href, label, Icon }) => (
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
