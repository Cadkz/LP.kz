import Link from 'next/link'
import type { CatalogFilter } from '@/lib/catalog'
import styles from './CatalogTopics.module.css'

type Topic = { slug: string; title: string }

/**
 * Темы каталога строкой-«чипами» над фильтром (арт-дирекшн 08.12.2026: выбор направления перед
 * погружением в каталог). Одно нажатие — каталог по теме; остальные условия фильтра сбрасываются.
 * На телефоне строка листается вбок, поэтому выбранная тема стоит сразу после «Все курсы» —
 * её видно без прокрутки.
 */
export function CatalogTopics({ topics, value }: { topics: Topic[]; value: CatalogFilter }) {
  if (topics.length < 2) return null
  const all = !value.topic && !value.software && !value.format && !value.q
  const ordered = [
    ...topics.filter((t) => t.slug === value.topic),
    ...topics.filter((t) => t.slug !== value.topic),
  ]
  return (
    <nav aria-label="Темы курсов" className={styles.wrap}>
      <ul className={styles.list}>
        <li>
          <Link href="/courses" className={styles.chip} aria-current={all ? 'page' : undefined}>
            Все курсы
          </Link>
        </li>
        {ordered.map((topic) => (
          <li key={topic.slug}>
            <Link
              href={`/courses?topic=${topic.slug}`}
              className={styles.chip}
              aria-current={value.topic === topic.slug ? 'page' : undefined}
            >
              {topic.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
