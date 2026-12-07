import Link from 'next/link'
import type { SearchHint } from '@/lib/searchHints'
import styles from './SearchHints.module.css'

/** Быстрые ссылки под полем поиска: «Часто ищут: Revit · AutoCAD · …» → каталог программы. */
export function SearchHints({
  hints,
  tone = 'light',
  onPick,
}: {
  hints: SearchHint[]
  /** dark — на тёмном первом экране. */
  tone?: 'light' | 'dark'
  onPick?: () => void
}) {
  if (!hints.length) return null
  return (
    <div className={tone === 'dark' ? `${styles.hints} ${styles.dark}` : styles.hints}>
      <span className={styles.label}>Часто ищут:</span>
      <ul className={styles.list}>
        {hints.map((hint) => (
          <li key={hint.href}>
            <Link href={hint.href} className={styles.chip} onClick={onPick}>
              {hint.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
