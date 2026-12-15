'use client'

import { useId } from 'react'
import styles from './AdminChoice.module.css'

type Props<T extends string> = {
  legend: string
  value: T | null
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}

/** Выбор одного варианта для своих блоков админки: обычные переключатели с подписью. */
export function AdminChoice<T extends string>({ legend, value, options, onChange }: Props<T>) {
  const name = useId()
  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{legend}</legend>
      {options.map((option) => (
        <label key={option.value} className={styles.option}>
          <input
            type="radio"
            name={name}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}
