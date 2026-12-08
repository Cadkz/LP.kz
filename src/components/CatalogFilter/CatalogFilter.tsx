import { Search } from 'lucide-react'
import Link from 'next/link'
import { SEARCH_MAX } from '@/domain/courseSearch.mjs'
import type { CatalogFilter as Filter } from '@/lib/catalog'
import { Button } from '../Button/Button'
import { FilterToggle } from '../FilterToggle/FilterToggle'
import styles from './CatalogFilter.module.css'

type Option = { slug: string; title: string }
type Props = { topics: Option[]; software: Option[]; value: Filter; count: number }

const FORMATS = [
  { slug: 'online', title: 'Онлайн в Zoom' },
  { slug: 'offline', title: 'Очно в учебном центре' },
  { slug: 'corporate', title: 'Даты по заявке' },
]

/**
 * Поиск по названию и фильтр каталога по теме, программе и формату: обычная форма GET —
 * фильтр попадает в адрес, ссылкой можно поделиться. На телефоне сразу видны только поиск,
 * кнопка «Фильтры» и число курсов; тема, программа и формат раскрываются кнопкой (открыты
 * сразу, если что-то выбрано) — мобильный аудит 08.12.2026.
 */
export function CatalogFilter({ topics, software, value, count }: Props) {
  const select = (name: keyof Filter, label: string, options: Option[], any: string) => (
    <label className={styles.field}>
      {label}
      <select name={name} defaultValue={value[name] ?? ''} className={styles.select}>
        <option value="">{any}</option>
        {options.map((option) => (
          <option key={option.slug} value={option.slug}>
            {option.title}
          </option>
        ))}
      </select>
    </label>
  )
  const active = Boolean(value.topic || value.software || value.format || value.q)
  const chosen = [value.topic, value.software, value.format].filter(Boolean).length
  return (
    <form
      method="get"
      action="/courses"
      className={styles.form}
      aria-label="Фильтр курсов"
      data-open={chosen > 0 ? '' : undefined}
    >
      <label className={`${styles.field} ${styles.search}`}>
        Поиск по названию
        <span className={styles.searchBox}>
          <Search size={20} strokeWidth={1.75} aria-hidden className={styles.searchIcon} />
          <input
            type="search"
            name="q"
            defaultValue={value.q ?? ''}
            maxLength={SEARCH_MAX}
            placeholder="Например: Revit, ЛИРА, сметы"
            className={styles.input}
          />
        </span>
      </label>
      <div className={styles.bar}>
        <FilterToggle active={chosen} />
        <p className={styles.count} aria-live="polite">
          Курсов: {count}
        </p>
      </div>
      <div className={styles.more}>
        {select('topic', 'Тема', topics, 'Все темы')}
        {select('software', 'Программа', software, 'Все программы')}
        {select('format', 'Формат', FORMATS, 'Любой формат')}
        <div className={styles.actions}>
          <Button type="submit">Показать</Button>
          {active && (
            <Link href="/courses" className={styles.reset}>
              Сбросить
            </Link>
          )}
        </div>
      </div>
    </form>
  )
}
