import { Fragment } from 'react'
import { APPLY_CONSENT_TEXT, ORDER_CONSENT_PARTS } from '@/domain/order.mjs'
import styles from './CartConsent.module.css'

type Props = {
  /** Есть за что платить: отметка с офертой. Нет — заявка, согласие только на обработку данных. */
  paid: boolean
  error?: string
}

const APPLY_LINKS = [
  { href: '/about/consent', label: 'Полный текст согласия' },
  { href: '/about/privacy-policy', label: 'политика конфиденциальности' },
]

/** Заказ: ссылки внутри фразы, отдельной строки ссылок нет. */
function OrderText() {
  return ORDER_CONSENT_PARTS.map(({ text, href }) =>
    href ? (
      <a key={text} href={href} target="_blank" rel="noreferrer">
        {text}
      </a>
    ) : (
      <Fragment key={text}>{text}</Fragment>
    ),
  )
}

function ApplyText() {
  return (
    <>
      {APPLY_CONSENT_TEXT}{' '}
      {APPLY_LINKS.map((link, index) => (
        <span key={link.href}>
          {index > 0 && ', '}
          <a href={link.href} target="_blank" rel="noreferrer">
            {link.label}
          </a>
        </span>
      ))}
    </>
  )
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
        <span>{paid ? <OrderText /> : <ApplyText />}</span>
      </label>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
