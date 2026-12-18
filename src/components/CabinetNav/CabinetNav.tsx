import { Award, BookOpen, LifeBuoy, ReceiptText, UserRound } from 'lucide-react'
import Link from 'next/link'
import { CabinetExit } from '../CabinetExit/CabinetExit'
import styles from './CabinetNav.module.css'

export type CabinetSection = 'courses' | 'certificates' | 'orders' | 'profile' | 'help'

const TABS = [
  { key: 'courses', href: '/cabinet', label: 'Мои курсы', Icon: BookOpen },
  { key: 'certificates', href: '/cabinet/certificates', label: 'Сертификаты', Icon: Award },
  { key: 'orders', href: '/cabinet/orders', label: 'Мои заказы', Icon: ReceiptText },
  { key: 'profile', href: '/cabinet/profile', label: 'Профиль', Icon: UserRound },
] as const

const ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const

/** «ИА» из «Иванова Айгуль Сериковна»: фамилия и имя. */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

type Props = {
  active: CabinetSection | null
  /** ФИО ученика; в просмотре без регистрации — нет. */
  name: string | null
  email: string | null
  exit: boolean
  /** Заказы на эту почту есть: слушателю, за которого платили другие, раздел не нужен. */
  orders: boolean
  certificates: boolean
}

/**
 * Колонка кабинета (18.12.2026): кто вошёл, разделы, помощь и «Выйти». От 1200 px — слева от
 * страницы и не уезжает при прокрутке; уже — имя строкой и разделы над страницей.
 */
export function CabinetNav({ active, name, email, exit, orders, certificates }: Props) {
  const shown = { courses: true, certificates, orders, profile: true }
  const help = active === 'help'
  return (
    <aside className={styles.side}>
      <div className={styles.person}>
        <span className={styles.avatar} aria-hidden>
          {name ? initials(name) : <UserRound {...ICON} />}
        </span>
        <div className={styles.who}>
          {name && <p className={styles.name}>{name}</p>}
          {email && <p className={styles.email}>{email}</p>}
        </div>
        {exit && (
          <div className={styles.exitTop}>
            <CabinetExit quiet />
          </div>
        )}
      </div>
      <nav className={styles.tabs} aria-label="Разделы кабинета">
        {TABS.filter(({ key }) => shown[key]).map(({ key, href, label, Icon }) => (
          <Link
            key={key}
            href={href}
            className={`${styles.tab} ${active === key ? styles.active : ''}`}
            aria-current={active === key ? 'page' : undefined}
          >
            <Icon {...ICON} />
            {label}
          </Link>
        ))}
      </nav>
      <div className={styles.foot}>
        <Link
          href="/cabinet/help"
          className={`${styles.help} ${help ? styles.helpActive : ''}`}
          aria-current={help ? 'page' : undefined}
        >
          <LifeBuoy {...ICON} />
          Не вижу свой курс
        </Link>
        {exit && <CabinetExit quiet />}
      </div>
    </aside>
  )
}
