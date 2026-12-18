'use client'

import { CircleUserRound } from 'lucide-react'
import Link from 'next/link'
import { useStudentName } from '@/lib/studentName'
import styles from './CabinetLink.module.css'

/**
 * Вход в личный кабинет из шапки (от 640 px; на телефоне — в меню). Ученик вошёл — его имя
 * вместо «Кабинет» (от 1200 px; уже — только значок с подсказкой).
 */
export function CabinetLink() {
  const name = useStudentName()
  const label = name ? `Личный кабинет: ${name}` : 'Личный кабинет'
  return (
    <Link href="/cabinet" className={styles.link} aria-label={label} title={label}>
      <CircleUserRound size={24} strokeWidth={1.75} aria-hidden />
      <span className={styles.text}>{name ?? 'Кабинет'}</span>
    </Link>
  )
}
