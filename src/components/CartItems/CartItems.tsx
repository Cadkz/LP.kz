import type { ReactNode } from 'react'
import type { PayMode } from '@/domain/cart.mjs'
import type { CartLine } from '@/lib/cart'
import { CartItem } from '../CartItem/CartItem'
import { OrderSection } from '../OrderSection/OrderSection'
import styles from './CartItems.module.css'

type Props = {
  lines: CartLine[]
  seats: Record<string, number>
  modes: Record<string, PayMode>
  errors: Record<string, string>
  /** Название только что убранного курса — для строки «Вернуть». */
  removed: string | null
  onSeats: (key: string, value: number) => void
  onRemove: (key: string) => void
  onUndo: () => void
  step: number
  /** «Вся сумма или бронь» — сразу под курсом. */
  payMode?: ReactNode
}

/** Шаг 1 корзины: курсы и места; после «Убрать» — строка «Вернуть», чтобы не ошибиться. */
export function CartItems({
  lines,
  seats,
  modes,
  errors,
  removed,
  onSeats,
  onRemove,
  onUndo,
  step,
  payMode,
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
            error={errors[`items.${index}.seats`]}
            onSeats={(value) => onSeats(line.key, value)}
            onRemove={() => onRemove(line.key)}
          />
        ))}
      </div>
      {lines.some((line) => line.time) && <p className={styles.zone}>Время занятий — по Астане.</p>}
      {payMode}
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
