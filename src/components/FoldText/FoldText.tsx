import type { ReactNode } from 'react'
import styles from './FoldText.module.css'

/**
 * Длинный текст, свёрнутый до первых строк: «Читать полностью» / «Свернуть» без скриптов (флажок).
 * Полный текст всегда в разметке — его видят поисковики и поиск по странице.
 */
export function FoldText({ long, children }: { long: boolean; children: ReactNode }) {
  if (!long) return children
  return (
    <div className={styles.box}>
      <div className={styles.text}>{children}</div>
      <label className={styles.toggle}>
        <input type="checkbox" className={styles.check} aria-label="Показать текст полностью" />
        <span className={styles.more}>Читать полностью</span>
        <span className={styles.less}>Свернуть</span>
      </label>
    </div>
  )
}
