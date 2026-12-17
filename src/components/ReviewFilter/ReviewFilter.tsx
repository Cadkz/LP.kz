'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import styles from './ReviewFilter.module.css'

type Option = { slug: string; title: string; count: number }

type Props = {
  programs: Option[]
  courses: Option[]
  program: string | null
  course: string | null
  sort: 'new' | 'long'
  total: number
}

type Choice = { program?: string | null; course?: string | null; sort?: string }

/** Адрес отбора: пустые и обычные значения в него не пишем. */
function address({ program, course, sort }: Choice) {
  const params = new URLSearchParams()
  if (course) params.set('course', course)
  else if (program) params.set('program', program)
  if (sort && sort !== 'new') params.set('sort', sort)
  const query = params.toString()
  return query ? `/reviews?${query}` : '/reviews'
}

/**
 * Отбор отзывов (18.12.2026): программы одной строкой кнопок, курс и порядок — двумя списками
 * справа. Кнопки — обычные ссылки: работают без скриптов, отбор можно отправить ссылкой.
 */
export function ReviewFilter({ programs, courses, program, course, sort, total }: Props) {
  const router = useRouter()
  const go = (choice: Choice) => router.push(address(choice), { scroll: false })
  const chip = (slug: string | null, title: string, count: number) => (
    <li key={slug ?? 'all'}>
      <Link
        href={address({ program: slug, sort })}
        className={styles.chip}
        aria-current={program === slug && (slug || !course) ? 'page' : undefined}
        scroll={false}
      >
        {title} <span className={styles.count}>{count}</span>
      </Link>
    </li>
  )
  return (
    <div className={styles.bar}>
      <nav aria-label="Отзывы по программам" className={styles.wrap}>
        <ul className={styles.list}>
          {chip(null, 'Все', total)}
          {programs.map((item) => chip(item.slug, item.title, item.count))}
        </ul>
      </nav>
      <div className={styles.selects}>
        <select
          className={styles.select}
          aria-label="Курс"
          value={course ?? ''}
          onChange={(event) => go({ program, course: event.target.value || null, sort })}
        >
          <option value="">Все курсы</option>
          {courses.map((item) => (
            <option key={item.slug} value={item.slug}>
              {item.title} ({item.count})
            </option>
          ))}
        </select>
        <select
          className={styles.select}
          aria-label="Порядок"
          value={sort}
          onChange={(event) => go({ program, course, sort: event.target.value })}
        >
          <option value="new">Сначала новые</option>
          <option value="long">Сначала подробные</option>
        </select>
      </div>
    </div>
  )
}
