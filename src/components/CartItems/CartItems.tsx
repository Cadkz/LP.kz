import type { PayMode } from '@/domain/cart.mjs'
import type { CartLine } from '@/lib/cart'
import { CartItem } from '../CartItem/CartItem'
import { OrderSection } from '../OrderSection/OrderSection'
import styles from './CartItems.module.css'

type Props = {
  lines: CartLine[]
  seats: Record<string, number>
  modes: Record<string, PayMode>
  cancelDays: number
  errors: Record<string, string>
  /** Название только что убранного курса — для строки «Вернуть». */
  removed: string | null
  onSeats: (key: string, value: number) => void
  onMode: (key: string, value: PayMode) => void
  onRemove: (key: string) => void
  onUndo: () => void
  step: number
}

/** Шаг 1 корзины: курсы и места; после «Убрать» — строка «Вернуть», чтобы не ошибиться. */
export function CartItems({
  lines,
  seats,
  modes,
  cancelDays,
  errors,
  removed,
  onSeats,
  onMode,
  onRemove,
  onUndo,
  step,
}: Props) {
  return (
    <OrderSection title="Курсы и места" step={step}>
      <div className={styles.list}>
        {lines.map((line, index) => (
          <CartItem
            key={line.key}
            line={line}
            seats={seats[line.key] ?? 1}
            mode={modes[line.key] ?? 'full'}
            cancelDays={cancelDays}
            error={errors[`items.${index}.seats`]}
            onSeats={(value) => onSeats(line.key, value)}
            onMode={(value) => onMode(line.key, value)}
            onRemove={() => onRemove(line.key)}
          />
        ))}
      </div>
      {removed !== null && (
        <p className={styles.undo} role="status">
          <span>Курс «{removed}» убран из корзины.</span>
          <button type="button" className={styles.undoButton} onClick={onUndo}>
            Вернуть
          </button>
        </p>
      )}
    </OrderSection>
  )
}
