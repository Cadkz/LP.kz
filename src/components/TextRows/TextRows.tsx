import type { ReactNode } from 'react'
import { textRows } from '@/domain/textRows.mjs'
import { BodyText } from '../BodyText/BodyText'
import styles from './TextRows.module.css'

/**
 * Текст страницы из админки строками (18.12.2026): от 960 px название раздела слева, текст справа —
 * страница занимает всю рамку, а строка остаётся удобной длины. На телефоне — друг под другом.
 * Разделов нет — обычный текст. `after` — ещё одна строка не из админки («У нас учились»).
 */
export function TextRows({
  markup,
  after,
}: {
  markup: string | null | undefined
  after?: { title: string; content: ReactNode } | null
}) {
  const rows = textRows(markup)
  if (rows.length < 2 && !after) return <BodyText markup={markup} />
  return (
    <div className={styles.rows}>
      {rows.map((row) => (
        <section key={row.title ?? 'intro'} className={styles.row}>
          {row.title && <h2 className={styles.title}>{row.title}</h2>}
          <div className={styles.text}>
            <BodyText markup={row.body} />
          </div>
        </section>
      ))}
      {after && (
        <section className={styles.row}>
          <h2 className={styles.title}>{after.title}</h2>
          <div className={styles.text}>{after.content}</div>
        </section>
      )}
    </div>
  )
}
