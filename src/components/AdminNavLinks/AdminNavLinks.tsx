import styles from './AdminNavLinks.module.css'

const LINKS = [
  { href: '/admin/bitrix24', label: 'Битрикс24 и заявки' },
  { href: '/admin/telegram', label: 'Telegram' },
  { href: '/admin/schedule', label: 'Расписание курсов' },
  { href: '/admin/course-interest', label: 'Интерес к курсам' },
  { href: '/admin/assistant-check', label: 'Проверка Лайни' },
  { href: '/admin/import', label: 'Перенос со старого сайта' },
  { href: '/admin/old-addresses', label: 'Старые адреса' },
]

/** Свои страницы админки — в меню под коллекциями. */
export function AdminNavLinks() {
  return (
    <nav className={styles.root} aria-label="Служебные страницы">
      <p className={styles.label}>Сервис</p>
      {LINKS.map((link) => (
        <a key={link.href} href={link.href} className={styles.link}>
          {link.label}
        </a>
      ))}
    </nav>
  )
}
