import type { ReactNode } from 'react'
import styles from './PageIntro.module.css'

/** Заголовок страницы: красная черта, h1 и вводный абзац не шире --measure. */
export function PageIntro({
  title,
  lead,
  meta,
}: {
  title: string
  lead?: string | null
  meta?: ReactNode
}) {
  return (
    <header className={styles.intro}>
      <h1 className={styles.title}>{title}</h1>
      {lead && <p className={styles.lead}>{lead}</p>}
      {meta && <p className={styles.meta}>{meta}</p>}
    </header>
  )
}
