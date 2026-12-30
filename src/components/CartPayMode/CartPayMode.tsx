import { bookingTerms, type PayMode } from '@/domain/cart.mjs'
import { untilText } from '@/domain/invoiceTime.mjs'
import { formatKzt } from '@/lib/format'
import styles from './CartPayMode.module.css'

type Props = {
  value: PayMode
  /** Вся сумма по курсам с оплатой на сайте. */
  full: number
  /** Бронь по тем же курсам (за все места). */
  booking: number
  cancelDays: number
  refundable: boolean
  /** Последний день доплаты; у курсов разные старты — null. */
  restUntil: string | null
  /** Старты разные: остаток и срок каждого курса; иначе пусто. */
  restByCourse: { key: string; title: string; rest: number; until: string }[]
  /** Выбрана рассрочка Kaspi: бронь к ней не добавляется. */
  credit: boolean
  onChange: (mode: PayMode) => void
}

/**
 * Сколько платить сейчас — один выбор на весь заказ (аудит 14.12), сразу под курсом: это меняет сумму,
 * поэтому спрашиваем до данных и способа оплаты (аудит 25.12.2026, № 28):
 * вся сумма или только бронь. Бронь закрепляет место, пока человек сравнивает учебные центры;
 * остаток — до начала курса. Условия брони — сразу под выбором. Остаток, его срок и правила брони в
 * корзине только здесь (аудит 28.12.2026, № 12): в строке курса и в итоге они повторялись.
 */
export function CartPayMode({
  value,
  full,
  booking,
  cancelDays,
  refundable,
  restUntil,
  restByCourse,
  credit,
  onChange,
}: Props) {
  const options = [
    { mode: 'full' as const, label: 'Всю сумму', sum: formatKzt(full), note: null },
    {
      mode: 'booking' as const,
      label: 'Только бронь',
      sum: formatKzt(booking),
      note: `остаток ${formatKzt(full - booking).replaceAll(' ', '\u00a0')} — ${untilText(restUntil)}`,
    },
  ]
  return (
    <fieldset className={styles.wrap}>
      <legend className={styles.legend}>Сколько оплатить сейчас</legend>
      <div className={styles.switch}>
        {options.map((option) => (
          <label key={option.mode} className={styles.option}>
            <input
              type="radio"
              name="payMode"
              value={option.mode}
              checked={value === option.mode}
              onChange={() => onChange(option.mode)}
              className={styles.radio}
            />
            <span className={styles.text}>
              <span className={styles.label}>{option.label}</span>
              <span className={styles.sum}>{option.sum}</span>
              {option.note && (
                <span className={`${styles.label} ${styles.note}`}>{option.note}</span>
              )}
            </span>
          </label>
        ))}
      </div>
      {value === 'booking' && (
        <div className={styles.terms}>
          <p>{bookingTerms(cancelDays, refundable)}</p>
          {restByCourse.length > 0 && (
            <ul aria-label="Остаток по курсам">
              {restByCourse.map((course) => (
                <li key={course.key}>
                  {course.title}: остаток {formatKzt(course.rest)} — {course.until}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {credit && (
        <p className={styles.terms}>
          Выбрана рассрочка Kaspi: бронь не нужна, вся сумма делится на месяцы.
        </p>
      )}
    </fieldset>
  )
}
