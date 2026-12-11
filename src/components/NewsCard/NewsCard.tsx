import Image from 'next/image'
import Link from 'next/link'
import type { NewsItem } from '@/lib/news'
import styles from './NewsCard.module.css'

/** Карточка новости в списке: обложка 16 : 9 (или бежевая плашка), дата, название, анонс. */
export function NewsCard({ item }: { item: NewsItem }) {
  return (
    <Link href={`/news/${item.slug}`} className={styles.card} data-reveal="">
      <div className={styles.cover}>
        {item.cover ? (
          <Image
            src={item.cover.url}
            alt={item.cover.alt}
            fill
            quality={90}
            sizes="(min-width: 1200px) 410px, (min-width: 960px) 34vw, (min-width: 640px) 50vw, 100vw"
          />
        ) : (
          <span className={styles.kind}>{item.kindLabel}</span>
        )}
      </div>
      <div className={styles.text}>
        {item.date && <time dateTime={item.dateIso ?? undefined}>{item.date}</time>}
        <h3 className={styles.title}>{item.title}</h3>
        {item.excerpt && <p className={styles.excerpt}>{item.excerpt}</p>}
      </div>
    </Link>
  )
}
