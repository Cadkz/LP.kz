import { catalogParts } from '@/domain/catalogParts.mjs'
import type { CourseCard } from '@/lib/catalog'
import styles from './CatalogNav.module.css'

export const PART_TITLES = {
  groups: 'Ближайшие группы',
  request: 'По заявке',
  recorded: 'Курсы в записи',
} as const

/**
 * Ссылки на части каталога с числом курсов (аудит 25.12.2026, № 7): без них вторая и третья не видны без
 * прокрутки. Стоят в одной строке с общим числом курсов (30.12.2026: карточки начинаются выше).
 */
export function CatalogNav({ courses }: { courses: CourseCard[] }) {
  const parts = catalogParts(courses)
  if (parts.length < 2) return null
  return (
    <nav aria-label="Части каталога">
      <ul className={styles.nav}>
        {parts.map((part) => (
          <li key={part.key}>
            <a href={`#${part.key}`} className={styles.link}>
              {PART_TITLES[part.key]} <span className={styles.number}>{part.courses.length}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
