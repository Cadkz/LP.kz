import type { ReactNode } from 'react'
import { longWords } from '@/domain/nbsp.mjs'
import styles from './PageIntro.module.css'

/**
 * Заголовок страницы: красная черта, h1 и вводный абзац не шире --measure. С надписью
 * `overline` («КАТАЛОГ · 117 КУРСОВ») — редакционный вид (арт-дирекшн 08.12.2026): черта уходит
 * в строку капсом над заголовком.
 */
export function PageIntro({
  title,
  lead,
  meta,
  overline,
  actions,
}: {
  title: string
  lead?: string | null
  meta?: ReactNode
  overline?: string
  /** Кнопки под вводным абзацем — главное действие страницы на первом экране. */
  actions?: ReactNode
}) {
  return (
    <header className={styles.intro}>
      {overline && <p className={styles.overline}>{overline}</p>}
      <h1 className={overline ? styles.plain : styles.title}>{longWords(title)}</h1>
      {lead && <p className={styles.lead}>{lead}</p>}
      {meta && <p className={styles.meta}>{meta}</p>}
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}
