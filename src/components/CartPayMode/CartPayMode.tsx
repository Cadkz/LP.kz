import { bookingTerms, type PayMode } from '@/domain/cart.mjs'
import { formatKzt } from '@/lib/format'
import styles from './CartPayMode.module.css'

type Props = {
  name: string
  value: PayMode
  full: number
  booking: number
  cancelDays: number
  onChange: (mode: PayMode) => void
}

/**
 * Полностью или бронь (владелец, 07.12): бронь закрепляет место за клиентом сразу, пока он
 * сравнивает учебные центры; остаток — до начала курса.
 */
export function CartPayMode({ name, value, full, booking, cancelDays, onChange }: Props) {
  const options = [
    { mode: 'full' as const, label: 'Оплатить полностью', sum: full },
    { mode: 'booking' as const, label: 'Забронировать место', sum: booking },
  ]
  return (
    <div className={styles.wrap}>
      <div className={styles.switch} role="radiogroup" aria-label="Как оплатить курс">
        {options.map((option) => (
          <label key={option.mode} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={option.mode}
              checked={value === option.mode}
              onChange={() => onChange(option.mode)}
              className={styles.radio}
            />
            <span className={styles.text}>
              <span className={styles.label}>{option.label}</span>
              <span className={styles.sum}>{formatKzt(option.sum)}</span>
            </span>
          </label>
        ))}
      </div>
      {value === 'booking' && <p className={styles.terms}>{bookingTerms(cancelDays)}</p>}
    </div>
  )
}
