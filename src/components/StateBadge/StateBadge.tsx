import type { CourseActionKind, SaleState } from '@/lib/catalog'
import styles from './StateBadge.module.css'

const LABELS: Record<SaleState | CourseActionKind, string> = {
  sale: 'Идёт набор',
  reserve: 'Запись в резерв',
  running: 'Группа уже занимается',
  full: 'Мест нет',
  corporate: 'Даты по заявке',
}

/** Коротко — где мало места (карточка в каталоге на телефоне). */
const SHORT: Partial<typeof LABELS> = { reserve: 'Резерв' }

/** Метка запуска: набор, резерв (старт позже 3 месяцев), уже идёт, мест нет, даты по заявке (дат нет). */
export function StateBadge({
  state,
  short = false,
}: {
  state: SaleState | CourseActionKind
  short?: boolean
}) {
  return (
    <span className={`${styles.badge} ${styles[state]}`}>
      {(short && SHORT[state]) || LABELS[state]}
    </span>
  )
}
