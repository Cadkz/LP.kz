'use client'

import { Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'
import styles from './PasswordInput.module.css'

type Props = {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  /** current-password — вход; new-password — новый пароль (браузер предложит сохранить). */
  autoComplete: 'current-password' | 'new-password'
  hint?: string
  error?: string
  required?: boolean
}

/**
 * Поле пароля с кнопкой «Показать»: людям в возрасте трудно набрать пароль вслепую — так они видят,
 * что напечатали (раскладка, Caps Lock).
 */
export function PasswordInput({
  id,
  label,
  value,
  onChange,
  autoComplete,
  hint,
  error,
  required = true,
}: Props) {
  const [shown, setShown] = useState(false)
  return (
    <RequestField id={id} label={label} hint={hint} error={error} required={required}>
      <div className={styles.box}>
        <input
          id={id}
          name={id}
          className={`${field.input} ${styles.input}`}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={value}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className={styles.toggle}
          aria-label={shown ? 'Скрыть пароль' : 'Показать пароль'}
          aria-pressed={shown}
          aria-controls={id}
          onClick={() => setShown(!shown)}
        >
          {shown ? (
            <EyeOff size={20} strokeWidth={1.75} aria-hidden />
          ) : (
            <Eye size={20} strokeWidth={1.75} aria-hidden />
          )}
        </button>
      </div>
    </RequestField>
  )
}
