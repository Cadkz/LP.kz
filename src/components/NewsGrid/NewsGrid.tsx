import type { NewsItem } from '@/lib/news'
import { NewsCard } from '../NewsCard/NewsCard'
import styles from './NewsGrid.module.css'

/**
 * Карточки новостей: на телефоне строками с миниатюрой, 2 — от 640 px, 3 — от 960 px.
 * single — на телефоне только первая (главная, мобильный аудит 08.12.2026), остальные от 640 px.
 */
export function NewsGrid({ items, single = false }: { items: NewsItem[]; single?: boolean }) {
  return (
    <div className={single ? `${styles.grid} ${styles.single}` : styles.grid}>
      {items.map((item) => (
        <NewsCard key={item.slug} item={item} row={!single} />
      ))}
    </div>
  )
}
