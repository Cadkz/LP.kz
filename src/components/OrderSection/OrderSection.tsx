import type { ReactNode } from 'react'
import styles from './OrderSection.module.css'

/** Блок формы заказа: заголовок, подпись под ним и поля. */
export function OrderSection({
  title,
  note,
  children,
}: {
  title: string
  note?: ReactNode
  children: ReactNode
}) {
  return (
    <fieldset className={styles.section}>
      <legend className={styles.title}>{title}</legend>
      {note && <p className={styles.note}>{note}</p>}
      {children}
    </fieldset>
  )
}

export { styles as orderSectionStyles }
