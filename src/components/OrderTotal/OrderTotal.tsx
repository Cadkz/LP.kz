import { formatKzt } from '@/lib/format'
import styles from './OrderTotal.module.css'

/** «2 места × 120 000 ₸» и «Итого 240 000 ₸». Только показ: сумму пересчитывает сервер. */
export function OrderTotal({
  price,
  seats,
  total,
}: {
  price: number
  seats: number
  total: number
}) {
  return (
    <div className={styles.total} aria-live="polite">
      <span className={styles.calc}>
        {seats} × {formatKzt(price)}
      </span>
      <span className={styles.sum}>Итого {formatKzt(total)}</span>
    </div>
  )
}
