import styles from './SearchFixed.module.css'

/** Исправили опечатку (аудит 28.12.2026, № 27): говорим, по какому слову нашли. */
export function SearchFixed({ query }: { query: string }) {
  return (
    <p className={styles.fixed} role="status">
      Показали по запросу <strong>«{query}»</strong>
    </p>
  )
}
