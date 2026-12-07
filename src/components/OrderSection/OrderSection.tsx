import type { ReactNode } from 'react'
import styles from './OrderSection.module.css'

/** Блок формы заказа: заголовок, подпись под ним и поля. */
export function OrderSection({
  title,
  note,
  step,
  children,
}: {
  title: string
  note?: ReactNode
  /** Номер шага в корзине: кружок с цифрой перед заголовком. */
  step?: number
  children: ReactNode
}) {
  return (
    <fieldset className={styles.section}>
      <legend className={`${styles.title} ${step ? styles.stepTitle : ''}`}>
        {step && (
          <span className={styles.step} aria-hidden>
            {step}
          </span>
        )}
        {step && <span className={styles.visuallyHidden}>Шаг {step}. </span>}
        {title}
      </legend>
      {note && <p className={styles.note}>{note}</p>}
      {children}
    </fieldset>
  )
}

export { styles as orderSectionStyles }
