import { monthlyPayment, PAYMENT_LABELS } from '@/domain/order.mjs'
import { formatKzt } from '@/lib/format'
import { OrderSection } from '../OrderSection/OrderSection'
import styles from './OrderPayment.module.css'

type Props = {
  methods: string[]
  value: string
  onChange: (method: string) => void
  total: number
  months: number | null
  invoiceReady: boolean
  error?: string
}

/**
 * Что будет после заказа — только правда: онлайн-оплата и Kaspi на сайте подключаются на этапе 5,
 * пока счёт или ссылку присылает менеджер.
 */
function hint(method: string, total: number, months: number | null, invoiceReady: boolean) {
  switch (method) {
    case 'kaspi':
      return 'Менеджер пришлёт счёт в Kaspi.kz — оплатите в приложении.'
    case 'kaspi-credit': {
      const monthly = monthlyPayment(total, months)
      return monthly && months
        ? `${months} мес. по ${formatKzt(monthly)}. Счёт на рассрочку пришлёт менеджер в Kaspi.kz.`
        : 'Счёт на рассрочку пришлёт менеджер в Kaspi.kz.'
    }
    case 'invoice':
      return invoiceReady
        ? 'Счёт PDF — сразу после оформления и на почту.'
        : 'Счёт на оплату пришлёт менеджер на почту.'
    default:
      return 'Visa, Mastercard. Ссылку на оплату пришлёт менеджер.'
  }
}

/** Способ оплаты (ТЗ): физлицу — Kaspi, рассрочка Kaspi, картой; организации — счёт, картой. */
export function OrderPayment({
  methods,
  value,
  onChange,
  total,
  months,
  invoiceReady,
  error,
}: Props) {
  return (
    <OrderSection title="Способ оплаты">
      <div className={styles.list} role="radiogroup" aria-label="Способ оплаты">
        {methods.map((method) => (
          <label key={method} className={styles.option}>
            <input
              type="radio"
              name="payment"
              value={method}
              checked={value === method}
              onChange={() => onChange(method)}
              className={styles.radio}
            />
            <span className={styles.text}>
              <span className={styles.label}>
                {PAYMENT_LABELS[method as keyof typeof PAYMENT_LABELS]}
              </span>
              <span className={styles.hint}>{hint(method, total, months, invoiceReady)}</span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </OrderSection>
  )
}
