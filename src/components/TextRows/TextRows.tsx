import { textRows } from '@/domain/textRows.mjs'
import { BodyText } from '../BodyText/BodyText'
import styles from './TextRows.module.css'

/**
 * Текст страницы из админки строками (18.12.2026): от 960 px название раздела слева, текст справа —
 * страница занимает всю рамку, а строка остаётся удобной длины. На телефоне — друг под другом.
 * Разделов нет — обычный текст.
 */
export function TextRows({ markup }: { markup: string | null | undefined }) {
  const rows = textRows(markup)
  if (rows.length < 2) return <BodyText markup={markup} />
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
    </div>
  )
}
