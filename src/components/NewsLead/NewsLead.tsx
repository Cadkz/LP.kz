import Image from 'next/image'
import Link from 'next/link'
import type { NewsItem } from '@/lib/news'
import styles from './NewsLead.module.css'

/**
 * Свежая новость невысокой полосой (владелец, 30.12.2026: крупная занимала весь экран и заслоняла
 * остальные): обложка слева, дата, название и две строки анонса справа. На телефоне — такая же строка с
 * миниатюрой, как у остальных новостей.
 */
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
            sizes="(min-width: 640px) 280px, 96px"
          />
        </div>
      )}
      <div className={styles.text}>
        <p className={styles.meta}>
          {item.date && <time dateTime={item.dateIso ?? undefined}>{item.date}</time>}
          <span className={styles.kind}>{item.topic}</span>
        </p>
        <h3 className={styles.title}>{item.title}</h3>
        {item.excerpt && <p className={styles.excerpt}>{item.excerpt}</p>}
      </div>
    </Link>
  )
}
