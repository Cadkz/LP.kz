'use client'

import { CircleUserRound } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { useStudentName, useStudentPhoto } from '@/lib/studentName'
import styles from './CabinetLink.module.css'

/**
 * Вход в личный кабинет из шапки (от 640 px; на телефоне — в меню). Ученик вошёл — его имя
 * вместо «Кабинет» (от 1200 px; уже — только значок с подсказкой).
 * Загрузил фото в профиле — оно вместо значка.
 */
export function CabinetLink() {
  const name = useStudentName()
  const photo = useStudentPhoto()
  const label = name ? `Личный кабинет: ${name}` : 'Личный кабинет'
  return (
    <Link href="/cabinet" className={styles.link} aria-label={label} title={label}>
      {photo ? (
        <Image src={photo} alt="" width={24} height={24} unoptimized className={styles.photo} />
      ) : (
        <CircleUserRound size={24} strokeWidth={1.75} aria-hidden />
      )}
      <span className={styles.text}>{name ?? 'Кабинет'}</span>
    </Link>
  )
}
