import { Search } from 'lucide-react'
import Link from 'next/link'
import type { ReactNode } from 'react'
import { SEARCH_MAX } from '@/domain/courseSearch.mjs'
import { plural } from '@/domain/homeStats.mjs'
import { type CatalogFilter as Filter, LEVEL_LABELS } from '@/lib/catalog'
import { AutoSubmit } from '../AutoSubmit/AutoSubmit'
import { Button } from '../Button/Button'
import { FilterToggle } from '../FilterToggle/FilterToggle'
import styles from './CatalogFilter.module.css'

type Option = { slug: string; title: string }
type Props = {
  software: Option[]
  professions: Option[]
  value: Filter
  count: number
  /** Ссылки на части каталога — в строке с числом курсов. */
  parts?: ReactNode
}

const FORMATS = [
  { slug: 'online', title: 'Онлайн' },
  { slug: 'offline', title: 'Очно' },
  { slug: 'corporate', title: 'Даты по заявке' },
]
const LEVELS = Object.entries(LEVEL_LABELS).map(([slug, title]) => ({ slug, title }))

/**
 * Фильтр каталога одной строкой (18.12.2026): поиск, программа, профессия, уровень, формат. Выбор в списке
 * применяется сразу. Направление выбирают кнопками выше — второго списка «Тема» больше нет, выбранное
 * направление сохраняется. Форма GET: фильтр — в адресе, ссылкой можно поделиться. На телефоне
 * списки — под кнопкой «Фильтры».
 */
export function CatalogFilter({ software, professions, value, count, parts }: Props) {
  const select = (name: keyof Filter, label: string, options: Option[], any: string) => (
    <select
      name={name}
      defaultValue={value[name] ?? ''}
      className={styles.select}
      aria-label={label}
      data-chosen={value[name] ? '' : undefined}
    >
      <option value="">{any}</option>
      {options.map((option) => (
        <option key={option.slug} value={option.slug}>
          {option.title}
        </option>
      ))}
    </select>
  )
  const chosen = [value.software, value.who, value.level, value.format].filter(Boolean).length
  return (
    <form
      method="get"
      action="/courses"
      className={styles.form}
      aria-label="Фильтр курсов"
      data-open={chosen > 0 ? '' : undefined}
    >
      <AutoSubmit />
      {value.topic && <input type="hidden" name="topic" value={value.topic} />}
      <span className={styles.searchBox}>
        <Search size={20} strokeWidth={1.75} aria-hidden className={styles.searchIcon} />
        <input
          type="search"
          name="q"
          defaultValue={value.q ?? ''}
          maxLength={SEARCH_MAX}
          placeholder="Курс, программа или профессия"
          aria-label="Поиск по названию"
          enterKeyHint="search"
          className={styles.input}
        />
      </span>
      <div className={styles.more}>
        {select('software', 'Программа', software, 'Все программы')}
        {select('who', 'Профессия', professions, 'Любая профессия')}
        {select('level', 'Уровень', LEVELS, 'Любой уровень')}
        {select('format', 'Формат', FORMATS, 'Любой формат')}
        <noscript>
          <Button type="submit">Показать</Button>
        </noscript>
      </div>
      <div className={styles.bar}>
        <FilterToggle active={chosen} />
        <p className={styles.count} aria-live="polite">
          {count} {plural(count, 'курс', 'курса', 'курсов')}
          {(chosen > 0 || value.q || value.topic) && (
            <Link href="/courses" className={styles.reset}>
              Сбросить
            </Link>
          )}
        </p>
        {parts && <div className={styles.parts}>{parts}</div>}
      </div>
    </form>
  )
}
