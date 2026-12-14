'use client'

import { useState } from 'react'
import { formatKzt } from '@/lib/format'
import type { PromoState } from '@/lib/sales/promo'
import { Button } from '../Button/Button'
import { requestFieldStyles as field } from '../RequestField/RequestField'
import styles from './CartPromo.module.css'

type Props = {
  /** Что сказал сервер о введённом коде; null — код не вводили. */
  state: PromoState | null
  /** Скидка по промокоду за весь заказ (уже в суммах). */
  discount: number
  onApply: (code: string) => void
}

/**
 * Промокод в итоге корзины (GROWTH 7): свёрнут в ссылку «Есть промокод?», чтобы не отвлекать тех,
 * у кого его нет. Код проверяет и скидку считает сервер; здесь только ввод и ответ.
 */
export function CartPromo({ state, discount, onApply }: Props) {
  const [open, setOpen] = useState(Boolean(state))
  const [value, setValue] = useState(state?.code ?? '')

  if (state?.ok)
    return (
      <div className={styles.box}>
        <p className={styles.applied}>
          Промокод <strong>{state.code}</strong>: {state.label}
          {discount > 0 && <span className={styles.sum}> (−{formatKzt(discount)})</span>}
        </p>
        {state.note && <p className={styles.note}>{state.note}</p>}
        <button type="button" className={styles.link} onClick={() => onApply('')}>
          Убрать промокод
        </button>
      </div>
    )

  if (!open)
    return (
      <button type="button" className={styles.link} onClick={() => setOpen(true)}>
        Есть промокод?
      </button>
    )

  const apply = () => onApply(value.trim())
  return (
    <div className={styles.box}>
      <label htmlFor="cart-promo" className={styles.label}>
        Промокод
      </label>
      <div className={styles.row}>
        <input
          id="cart-promo"
          className={field.input}
          value={value}
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={30}
          aria-invalid={state ? !state.ok : undefined}
          aria-describedby={state && !state.ok ? 'cart-promo-error' : undefined}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            // Enter в поле промокода — применить код, а не оформить заказ.
            if (event.key === 'Enter') {
              event.preventDefault()
              apply()
            }
          }}
        />
        <Button type="button" variant="outline" onClick={apply} disabled={!value.trim()}>
          Применить
        </Button>
      </div>
      {state && !state.ok && (
        <p id="cart-promo-error" className={styles.error} role="alert">
          {state.error}
        </p>
      )}
    </div>
  )
}
