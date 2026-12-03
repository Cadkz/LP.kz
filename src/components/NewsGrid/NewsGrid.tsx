import type { NewsItem } from '@/lib/news'
import { NewsCard } from '../NewsCard/NewsCard'
import styles from './NewsGrid.module.css'

/** Карточки новостей: 1 колонка на телефоне, 2 — от 640 px, 3 — от 960 px. */
export function NewsGrid({ items }: { items: NewsItem[] }) {
  return (
    <div className={styles.grid}>
      {items.map((item) => (
        <NewsCard key={item.slug} item={item} />
      ))}
    </div>
  )
}
