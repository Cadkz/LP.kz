import Link from 'next/link'
import styles from './CourseTags.module.css'

type Item = { id: number; slug?: string | null; title: string }

/** Темы и программы курса ссылками на каталог с фильтром. */
export function CourseTags({ topics, software }: { topics: Item[]; software: Item[] }) {
  const tags = [
    ...topics.map((t) => ({ href: `/courses?topic=${t.slug}`, title: t.title })),
    ...software.map((s) => ({ href: `/courses?software=${s.slug}`, title: s.title })),
  ]
  if (!tags.length) return null
  return (
    <ul className={styles.tags} aria-label="Темы и программы">
      {tags.map((tag) => (
        <li key={tag.href}>
          <Link href={tag.href} className={styles.tag}>
            {tag.title}
          </Link>
        </li>
      ))}
    </ul>
  )
}
