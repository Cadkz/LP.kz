import Image from 'next/image'
import Link from 'next/link'
import type { NewsItem } from '@/lib/news'
import styles from './NewsHero.module.css'

/**
 * Начало новости: путь с датой, заголовок кеглем названия курса, анонс и обложка под ними — как
 * обычно в статьях (владелец 18.12.2026, вечер: обложка справа от заголовка непривычна).
 */
export function NewsHero({ item, lead }: { item: NewsItem; lead: string | null }) {
  return (
    <header className={styles.hero}>
      <div className={styles.text}>
        <p className={styles.meta}>
          <Link href="/news" className="touch-zone">
            Новости
          </Link>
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
            sizes="(min-width: 1200px) 760px, (min-width: 960px) 64vw, 100vw"
          />
        </div>
      )}
    </header>
  )
}
