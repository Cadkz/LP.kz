import { CircleUserRound } from 'lucide-react'
import Link from 'next/link'
import styles from './CabinetLink.module.css'

/** Вход в личный кабинет из шапки (от 640 px; на телефоне — в меню). */
export function CabinetLink() {
  return (
    <Link
      href="/cabinet"
      className={styles.link}
      aria-label="Личный кабинет"
      title="Личный кабинет"
    >
      <CircleUserRound size={24} strokeWidth={1.75} aria-hidden />
      <span className={styles.text}>Кабинет</span>
    </Link>
  )
}
