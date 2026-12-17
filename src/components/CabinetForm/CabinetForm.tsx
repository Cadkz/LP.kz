import type { FormEvent, ReactNode } from 'react'
import styles from './CabinetForm.module.css'

type Props = {
  onSubmit: () => void
  title?: string
  /** Просмотр сотрудника: поля видны, менять нельзя. */
  disabled?: boolean
  children: ReactNode
}

/** Форма кабинета: белая карточка, поля сверху вниз. */
export function CabinetForm({ onSubmit, title, disabled, children }: Props) {
  function submit(event: FormEvent) {
    event.preventDefault()
    onSubmit()
  }
  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <fieldset className={styles.fields} disabled={disabled}>
        {title && <legend className={styles.title}>{title}</legend>}
        {children}
      </fieldset>
    </form>
  )
}

/** Ошибка или «готово» — обычным кеглем: их читают люди в возрасте. */
export function CabinetMessage({ error, done }: { error?: string | null; done?: string | null }) {
  if (error)
    return (
      <p className={styles.error} role="alert">
        {error}
      </p>
    )
  return done ? (
    <p className={styles.done} role="status">
      {done}
    </p>
  ) : null
}

type CheckProps = {
  name: string
  checked: boolean
  onChange: (checked: boolean) => void
  error?: string
  children: ReactNode
}

export function CabinetCheck({ name, checked, onChange, error, children }: CheckProps) {
  return (
    <div>
      <label className={styles.check}>
        <input
          type="checkbox"
          name={name}
          checked={checked}
          aria-invalid={Boolean(error)}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{children}</span>
      </label>
      <CabinetMessage error={error} />
    </div>
  )
}

/** Код с экрана вместо письма: только проверка на тестовой копии (src/lib/cabinet/viewer.ts). */
export function CabinetTestCode({ code }: { code: string | null }) {
  return code ? (
    <p className={styles.test} role="note">
      Проверка сотрудником: код {code}. Ученики его здесь не увидят, им придёт письмо.
    </p>
  ) : null
}

export { styles as cabinetFormStyles }
