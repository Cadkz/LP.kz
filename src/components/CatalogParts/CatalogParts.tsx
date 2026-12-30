import { catalogParts } from '@/domain/catalogParts.mjs'
import { plural } from '@/domain/homeStats.mjs'
import type { CourseCard as Card } from '@/lib/catalog'
import { CatalogList } from '../CatalogList/CatalogList'
import { PART_TITLES } from '../CatalogNav/CatalogNav'
import { CourseCard } from '../CourseCard/CourseCard'
import styles from './CatalogParts.module.css'

const PARTS = {
  groups: { note: null, first: 12 },
  request: {
    note: 'Открытых групп сейчас нет. Оставьте заявку — напишем, как только соберём группу.',
    first: 6,
  },
  recorded: {
    note: 'Ждать группу не нужно: смотрите уроки, когда удобно.',
    first: 6,
  },
} as const

/**
 * Каталог тремя частями (аудит 25.12.2026, № 7): куда можно записаться, что проводим по заявке, что есть
 * в записи. Ссылки на части — CatalogNav.
 */
export function CatalogParts({ courses }: { courses: Card[] }) {
  const parts = catalogParts(courses)
  return (
    <div className={styles.parts}>
      {parts.map(({ key, courses: own }) => {
        const { note, first } = PARTS[key]
        const title = PART_TITLES[key]
        return (
          <section key={key} id={key} className={styles.part} aria-labelledby={`${key}-title`}>
            <header className={styles.head}>
              <h2 id={`${key}-title`} className={styles.title}>
                {title}
              </h2>
              <p className={styles.count}>
                {own.length} {plural(own.length, 'курс', 'курса', 'курсов')}
              </p>
            </header>
            {note && <p className={styles.note}>{note}</p>}
            <CatalogList total={own.length} first={first}>
              {own.map((course) => (
                <CourseCard key={course.id} course={course} variant="row" />
              ))}
            </CatalogList>
          </section>
        )
      })}
    </div>
  )
}
