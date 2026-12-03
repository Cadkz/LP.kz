import Link from 'next/link'
import type { CatalogFilter as Filter } from '@/lib/catalog'
import { Button } from '../Button/Button'
import styles from './CatalogFilter.module.css'

type Option = { slug: string; title: string }
type Props = { topics: Option[]; software: Option[]; value: Filter; count: number }

const FORMATS = [
  { slug: 'online', title: 'Онлайн в Zoom' },
  { slug: 'offline', title: 'Очно в учебном центре' },
  { slug: 'corporate', title: 'Под группу (корпоративно)' },
]

/**
 * Фильтр каталога по теме, программе и формату: обычная форма GET без скриптов — фильтр
 * попадает в адрес, ссылкой можно поделиться.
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
  const active = Boolean(value.topic || value.software || value.format)
  return (
    <form method="get" action="/courses" className={styles.form} aria-label="Фильтр курсов">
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
      <p className={styles.count} aria-live="polite">
        Курсов: {count}
      </p>
    </form>
  )
}
