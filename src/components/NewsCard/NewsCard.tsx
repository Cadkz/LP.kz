import Image from 'next/image'
import Link from 'next/link'
import type { NewsItem } from '@/lib/news'
import { NewsSheet } from '../NewsSheet/NewsSheet'
import styles from './NewsCard.module.css'

/**
 * Карточка новости в списке: обложка 5 : 3 (или тёмный лист с пиктограммой темы), дата и тема, название, анонс —
 * через тонкие линии, как на cad.kz (владелец, 29.12.2026); у соседей в ряду линии на одной высоте.
 * row — на телефоне невысокой строкой: миниатюра, дата, название (от 640 px — обычная карточка).
 */
export function NewsCard({ item, row = false }: { item: NewsItem; row?: boolean }) {
  return (
    <Link
      href={`/news/${item.slug}`}
      className={row ? `${styles.card} ${styles.row}` : styles.card}
      data-reveal=""
    >
      <div className={item.cover ? styles.cover : `${styles.cover} ${styles.plain}`}>
        {item.cover ? (
          <Image
            src={item.cover.url}
            alt={item.cover.alt}
            fill
            quality={90}
            sizes="(min-width: 1200px) 410px, (min-width: 960px) 34vw, (min-width: 640px) 50vw, 100vw"
          />
        ) : (
          <NewsSheet topic={item.topic} />
        )}
      </div>
      <div className={styles.text}>
        <p className={styles.meta}>
          {item.date && <time dateTime={item.dateIso ?? undefined}>{item.date}</time>}
          <span className={styles.topic}>{item.topic}</span>
        </p>
        <h3 className={styles.title}>{item.title}</h3>
        {item.excerpt && (
          <div className={styles.about}>
            <p className={styles.excerpt}>{item.excerpt}</p>
          </div>
        )}
      </div>
    </Link>
  )
}
