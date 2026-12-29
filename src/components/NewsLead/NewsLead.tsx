import Image from 'next/image'
import Link from 'next/link'
import type { NewsItem } from '@/lib/news'
import styles from './NewsLead.module.css'

/** Свежая новость во всю рамку (18.12.2026): от 960 px обложка слева, дата, название и анонс справа. */
export function NewsLead({ item }: { item: NewsItem }) {
  return (
    <Link
      href={`/news/${item.slug}`}
      className={item.cover ? `${styles.lead} ${styles.withCover}` : styles.lead}
    >
      {item.cover && (
        <div className={styles.cover}>
          <Image
            src={item.cover.url}
            alt={item.cover.alt}
            fill
            priority
            quality={90}
            sizes="(min-width: 1200px) 730px, (min-width: 960px) 58vw, 100vw"
          />
        </div>
      )}
      <div className={styles.text}>
        <p className={styles.meta}>
          {item.date && <time dateTime={item.dateIso ?? undefined}>{item.date}</time>}
          <span className={styles.kind}>{item.topic}</span>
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
