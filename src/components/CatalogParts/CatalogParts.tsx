import { catalogParts } from '@/domain/catalogParts.mjs'
import { plural } from '@/domain/homeStats.mjs'
import type { CourseCard as Card } from '@/lib/catalog'
import { CatalogList } from '../CatalogList/CatalogList'
import { CourseCard } from '../CourseCard/CourseCard'
import styles from './CatalogParts.module.css'

const PARTS = {
  groups: { title: 'Ближайшие группы', note: null, first: 12 },
  request: {
    title: 'По заявке',
    note: 'Открытых групп сейчас нет. Оставьте заявку — напишем, как только соберём группу.',
    first: 6,
  },
  recorded: {
    title: 'Курсы в записи',
    note: 'Ждать группу не нужно: смотрите уроки, когда удобно.',
    first: 6,
  },
} as const

/**
 * Каталог тремя частями (аудит 25.12.2026, № 7): куда можно записаться, что проводим по заявке, что есть
 * в записи. Над списком — ссылки на части с числом курсов: иначе вторая и третья не видны без прокрутки.
 */
export function CatalogParts({ courses }: { courses: Card[] }) {
  const parts = catalogParts(courses)
  return (
    <>
      {parts.length > 1 && (
        <nav aria-label="Части каталога">
          <ul className={styles.nav}>
            {parts.map((part) => (
              <li key={part.key}>
                <a href={`#${part.key}`} className={styles.link}>
                  {PARTS[part.key].title}{' '}
                  <span className={styles.number}>{part.courses.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      <div className={styles.parts}>
        {parts.map(({ key, courses: own }) => {
          const { title, note, first } = PARTS[key]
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
    </>
  )
}
