import type { ReactNode } from 'react'
import styles from './RequestField.module.css'

type Props = {
  id: string
  label: string
  hint?: string
  error?: string
  required?: boolean
  children: ReactNode
}

/** Поле формы заявки: подпись, само поле, подсказка или ошибка под ним. */
export function RequestField({ id, label, hint, error, required, children }: Props) {
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {required && <span className={styles.required}> *</span>}
      </label>
      {children}
      {error ? (
        <p className={styles.error} id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p className={styles.hint} id={`${id}-hint`}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}

export { styles as requestFieldStyles }
