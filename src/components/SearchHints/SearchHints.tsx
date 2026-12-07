import Link from 'next/link'
import type { SearchHint } from '@/lib/searchHints'
import styles from './SearchHints.module.css'

/** Быстрые ссылки под полем поиска: «Часто ищут: Revit · AutoCAD · …» → каталог программы. */
export function SearchHints({ hints, onPick }: { hints: SearchHint[]; onPick?: () => void }) {
  if (!hints.length) return null
  return (
    <div className={styles.hints}>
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
