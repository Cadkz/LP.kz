import { headSpans } from '../../domain/tables.mjs'
import { InlineText } from '../InlineText/InlineText'
import styles from './ArticleTable.module.css'

type Props = { head: string[][] | null; rows: string[][] }

/** Ключи строк и ячеек: в таблицах старого сайта бывают одинаковые строки. */
const keyed = <T,>(items: T[], name: (item: T) => string) => {
  const seen = new Map<string, number>()
  return items.map((item): [string, T] => {
    const base = name(item)
    const count = (seen.get(base) ?? 0) + 1
    seen.set(base, count)
    return [`${base}#${count}`, item]
  })
}

/** Больше колонок списком не читается — остаётся прокрутка вбок. */
const LIST_COLUMNS = 4

/**
 * Таблица в тексте статьи (характеристики, сравнение комплектаций). Шапка бывает в несколько
 * строк: подпись над группой колонок занимает всю группу, как на старом сайте. Широкая
 * таблица прокручивается вбок внутри своей рамки, страница вбок не едет. Небольшая таблица с простой
 * шапкой (3–4 колонки) на телефоне — списком: название во всю ширину, под ним «Программа: Revit»
 * (визуальный аудит 30.12.2026).
 */
export function ArticleTable({ head, rows }: Props) {
  // Первые ячейки — чтобы две таблицы на странице назывались по-разному (для чтения с экрана).
  const about = [head?.[0]?.[0], rows[0]?.[0]].filter(Boolean).join(', ')
  const labels = head?.length === 1 ? (head[0] ?? []) : []
  const asList =
    labels.length >= 3 &&
    labels.length <= LIST_COLUMNS &&
    labels.every(Boolean) &&
    rows.every((row) => row.length === labels.length)
  return (
    <section
      className={asList ? `${styles.frame} ${styles.list}` : styles.frame}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: рамку широкой таблицы прокручивают с клавиатуры
      tabIndex={0}
      aria-label={about ? `Таблица: ${about}` : 'Таблица'}
    >
      <table className={styles.table}>
        {head && (
          <thead>
            {keyed(head, (row) => row.join('|')).map(([rowKey, row]) => (
              <tr key={rowKey}>
                {keyed(headSpans(row), (cell) => `${cell.text}/${cell.span}`).map(([key, cell]) => (
                  <th
                    key={key}
                    scope={cell.span > 1 ? 'colgroup' : 'col'}
                    colSpan={cell.span > 1 ? cell.span : undefined}
                    className={styles.head}
                  >
                    <InlineText text={cell.text} />
                  </th>
                ))}
              </tr>
            ))}
          </thead>
        )}
        <tbody>
          {keyed(rows, (row) => row.join('|')).map(([rowKey, row]) => (
            <tr key={rowKey}>
              {keyed(row, String).map(([key, cell], index) => (
                <td key={key} className={styles.cell} data-label={labels[index]}>
                  <InlineText text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}
