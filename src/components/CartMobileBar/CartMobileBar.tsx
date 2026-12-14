'use client'

import { formatKzt } from '@/lib/format'
import { focusField, focusFirstEmpty } from '@/lib/formFocus'
import styles from './CartMobileBar.module.css'

type Props = { label: string; sum: number | null }

/**
 * Полоса внизу экрана на телефоне: сколько платить сейчас и «Оформить». Кнопка ведёт к первому
 * незаполненному полю, а когда всё заполнено — к итогу с кнопкой заказа (аудит 14.12: раньше
 * прыгала к итогу мимо полей).
 */
export function CartMobileBar({ label, sum }: Props) {
  return (
    <div className={styles.bar} data-bottom-bar>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {sum !== null && <span className={styles.sum}>{formatKzt(sum)}</span>}
      </span>
      <button
        type="button"
        className={styles.go}
        onClick={(event) => {
          const form = event.currentTarget.closest('form')
          if (form && focusFirstEmpty(form)) return
          const total = document.getElementById('cart-total')
          if (total) focusField(total)
        }}
      >
        Оформить
      </button>
    </div>
  )
}
