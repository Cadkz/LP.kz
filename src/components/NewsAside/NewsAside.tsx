import Image from 'next/image'
import Link from 'next/link'
import type { NewsItem } from '@/lib/news'
import { ButtonLink } from '../Button/Button'
import styles from './NewsAside.module.css'

/**
 * Колонка справа от новости — «Читайте также», как на cad.kz: несколько свежих новостей строками
 * с миниатюрой, датой и названием (владелец 18.12.2026, вечер: курсы рядом с новостью не к месту).
 */
export function NewsAside({ items }: { items: NewsItem[] }) {
  if (!items.length) return null
  return (
    <aside className={styles.aside} aria-labelledby="news-aside">
      <h2 id="news-aside" className={styles.title}>
        Читайте также
      </h2>
      <ul className={styles.list}>
        {items.map((item) => (
          <li key={item.slug}>
            <Link href={`/news/${item.slug}`} className={styles.item}>
              <span className={item.cover ? styles.thumb : `${styles.thumb} ${styles.plain}`}>
                {item.cover && <Image src={item.cover.url} alt="" fill sizes="96px" />}
              </span>
              <span className={styles.text}>
                {item.date && <time dateTime={item.dateIso ?? undefined}>{item.date}</time>}
                <span className={styles.name}>{item.title}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <ButtonLink href="/news" variant="outline">
        Все новости
      </ButtonLink>
    </aside>
  )
}
