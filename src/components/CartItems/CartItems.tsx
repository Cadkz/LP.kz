import type { ReactNode } from 'react'
import { isPaidPath, type PayMode } from '@/domain/cart.mjs'
import { plural } from '@/domain/homeStats.mjs'
import type { CartLine } from '@/lib/cart'
import { CartItem } from '../CartItem/CartItem'
import { OrderSection } from '../OrderSection/OrderSection'
import styles from './CartItems.module.css'

type Props = {
  lines: CartLine[]
  seats: Record<string, number>
  modes: Record<string, PayMode>
  errors: Record<string, string>
  /** Названия только что убранных курсов — для строки «Вернуть». */
  removed: string[]
  onSeats: (key: string, value: number) => void
  onRemove: (key: string) => void
  /** «Оставить только этот»: остальные курсы убираем. */
  onKeep: (key: string) => void
  onUndo: () => void
  step: number
  /** «Вся сумма или бронь» — сразу под курсом. */
  payMode?: ReactNode
}

/**
 * Шаг 1 корзины: курсы и места; после «Убрать» — строка «Вернуть», чтобы не ошибиться. Курсов несколько —
 * говорим сколько (аудит 28.12.2026, № 7: клали два «для сравнения» и не замечали, что оба в заказе). Сам
 * сайт ничего не убирает.
 */
export function CartItems({
  lines,
  seats,
  modes,
  errors,
  removed,
  onSeats,
  onRemove,
  onKeep,
  onUndo,
  step,
  payMode,
}: Props) {
  const paid = lines.some((line) => isPaidPath(line.path))
  return (
    <OrderSection title="Курсы и места" step={step}>
      {lines.length > 1 && (
        <p className={styles.several}>
          <strong>
            {paid ? 'В заказе' : 'В заявке'} {lines.length}{' '}
            {plural(lines.length, 'курс', 'курса', 'курсов')}.
          </strong>{' '}
          Нужен один? Нажмите у него «Оставить только этот».
        </p>
      )}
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
            onKeep={lines.length > 1 ? () => onKeep(line.key) : undefined}
          />
        ))}
      </div>
      {lines.some((line) => line.time) && <p className={styles.zone}>Время занятий — по Астане.</p>}
      {payMode}
      {removed.length > 0 && (
        <p className={styles.undo} role="status">
          <span>
            {removed.length > 1
              ? `Убрали из корзины ${removed.length} ${plural(removed.length, 'курс', 'курса', 'курсов')}.`
              : `Курс «${removed[0]}» убран из корзины.`}
          </span>
          <button type="button" className={styles.undoButton} onClick={onUndo}>
            Вернуть
          </button>
        </p>
      )}
    </OrderSection>
  )
}
