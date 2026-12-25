import Link from 'next/link'
import { plural } from '@/domain/homeStats.mjs'
import type { ProgramLink } from '@/lib/searchHints'
import styles from './HomeProfessions.module.css'

/**
 * «Кем вы работаете?» (аудит 25.12.2026, № 10): заголовок главной говорит о профессии — здесь её
 * выбирают. Одно нажатие — каталог только с подходящими курсами. Последняя плитка — весь каталог.
 */
export function HomeProfessions({
  professions,
  total,
}: {
  professions: ProgramLink[]
  total: number
}) {
  return (
    <ul className={styles.grid}>
      {professions.map((item) => (
        <li key={item.href}>
          <Link href={item.href} className={styles.tile}>
            <span className={styles.name}>{item.title}</span>
            <span className={styles.count}>
              {item.courses} {plural(item.courses, 'курс', 'курса', 'курсов')}
            </span>
          </Link>
        </li>
      ))}
      <li>
        <Link href="/courses" className={`${styles.tile} ${styles.all}`}>
          <span className={styles.name}>Все курсы</span>
          <span className={styles.count}>{total} в каталоге</span>
        </Link>
      </li>
    </ul>
  )
}
