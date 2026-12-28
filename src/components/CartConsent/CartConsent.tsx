import { orderConsent } from '@/domain/order.mjs'
import styles from './CartConsent.module.css'

type Props = {
  /** Есть за что платить: отметка с офертой. Нет — заявка, согласие только на обработку данных. */
  paid: boolean
  error?: string
}

const LINKS = {
  order: [
    { href: '/about/oferta', label: 'Договор-оферта' },
    { href: '/about/refund', label: 'возврат' },
    { href: '/about/consent', label: 'полный текст согласия' },
  ],
  apply: [
    { href: '/about/consent', label: 'Полный текст согласия' },
    { href: '/about/privacy-policy', label: 'политика конфиденциальности' },
  ],
}

/** Отметка у кнопки корзины. Сама не ставится и между визитами не помнится. */
export function CartConsent({ paid, error }: Props) {
  return (
    <div className={styles.box}>
      <label className={styles.label}>
        <input
          type="checkbox"
          name="consent"
          className={styles.check}
          aria-invalid={Boolean(error)}
        />
        <span>
          {orderConsent(paid).text}{' '}
          {LINKS[paid ? 'order' : 'apply'].map((link, index) => (
            <span key={link.href}>
              {index > 0 && ', '}
              <a href={link.href} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            </span>
          ))}
        </span>
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
