import type { CourseActionKind, SaleState } from '@/lib/catalog'
import styles from './StateBadge.module.css'

const LABELS: Record<SaleState | CourseActionKind, string> = {
  sale: 'Идёт набор',
  reserve: 'Запись в резерв',
  running: 'Группа уже занимается',
  corporate: 'Под группу',
}

/** Метка запуска: набор, резерв (старт позже 3 месяцев), уже идёт, под корпоративную группу. */
export function StateBadge({ state }: { state: SaleState | CourseActionKind }) {
  return <span className={`${styles.badge} ${styles[state]}`}>{LABELS[state]}</span>
}
