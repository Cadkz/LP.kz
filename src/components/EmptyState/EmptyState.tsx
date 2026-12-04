import type { ReactNode } from 'react'
import styles from './EmptyState.module.css'

/**
 * Пустое состояние списка (каталог по фильтру, расписание, новости, тренеры, даты курса):
 * бежевая плашка с пояснением и, если есть, кнопками — куда пойти дальше. Один вид на весь сайт.
 */
export function EmptyState({ text, actions }: { text: string; actions?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p className={styles.text}>{text}</p>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  )
}
