import { UserRound } from 'lucide-react'
import Image from 'next/image'
import styles from './Avatar.module.css'

/** «ИА» из «Иванова Айгуль Сериковна»: два первых слова. */
function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('')
}

/** Кружок ученика: фото, без него — буквы имени, без имени — значок. Имя рядом пишет страница. */
export function Avatar({
  photo,
  name,
  large = false,
}: {
  photo: string | null
  name: string | null
  /** В профиле — 96 px, иначе 40 px. */
  large?: boolean
}) {
  return (
    <span className={large ? `${styles.avatar} ${styles.large}` : styles.avatar} aria-hidden>
      {photo ? (
        <Image src={photo} alt="" fill sizes="96px" unoptimized />
      ) : name ? (
        initials(name)
      ) : (
        <UserRound size={20} strokeWidth={1.75} />
      )}
    </span>
  )
}
