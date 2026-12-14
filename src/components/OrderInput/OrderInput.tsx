import type { InputHTMLAttributes } from 'react'
import { requestFieldStyles as field, RequestField } from '../RequestField/RequestField'

type Props = {
  name: string
  label: string
  hint?: string
  error?: string
  /** Необязательное поле: без звёздочки и aria-required. */
  optional?: boolean
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'name' | 'id'>

/** Поле формы заказа: id из имени (buyer.name → buyer-name), подсказка или ошибка под полем. */
export function OrderInput({ name, label, hint, error, optional = false, ...rest }: Props) {
  const id = name.replaceAll('.', '-')
  return (
    <RequestField id={id} label={label} required={!optional} hint={hint} error={error}>
      <input
        id={id}
        name={name}
        className={field.input}
        aria-invalid={Boolean(error)}
        aria-required={!optional}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        {...rest}
      />
    </RequestField>
  )
}
