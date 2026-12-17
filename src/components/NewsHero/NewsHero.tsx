import Image from 'next/image'
import Link from 'next/link'
import type { NewsItem } from '@/lib/news'
import styles from './NewsHero.module.css'

/**
 * Начало новости (18.12.2026): тёмный экран от края до края, как у курса, — дата, заголовок кеглем
 * названия курса и обложка справа. Раньше обложки на странице новости не было совсем.
 */
export function NewsHero({ item, lead }: { item: NewsItem; lead: string | null }) {
  return (
    <header className={item.cover ? `${styles.hero} ${styles.withCover}` : styles.hero}>
      <div className={styles.text}>
        <p className={styles.meta}>
          <Link href="/news">Новости</Link>
          {item.kind !== 'news' && <span>{item.kindLabel}</span>}
          {item.date && <time dateTime={item.dateIso ?? undefined}>{item.date}</time>}
        </p>
        <h1 className={styles.title}>{item.title}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
      </div>
      {item.cover && (
        <div className={styles.cover}>
          <Image
            src={item.cover.url}
            alt={item.cover.alt}
            fill
            priority
            quality={90}
            sizes="(min-width: 1200px) 520px, (min-width: 960px) 42vw, 100vw"
          />
        </div>
      )}
    </header>
  )
}
