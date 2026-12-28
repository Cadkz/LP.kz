'use client'

import { useEffect, useRef, useState } from 'react'
import { formatKzt } from '@/lib/format'
import { emptyField, focusFirstEmpty } from '@/lib/formFocus'
import styles from './CartMobileBar.module.css'

type Props = {
  label: string
  sum: number | null
  /** Действие, когда всё заполнено: «Забронировать», «Оплатить», «Получить счёт». */
  action: string
  busy: boolean
}

/**
 * Полоса внизу экрана на телефоне: сколько платить сейчас и кнопка. Пока есть пустые обязательные
 * поля — «Заполнить данные» и ведёт к первому из них; заполнено — кнопка способа оплаты (аудит
 * 25.12.2026, № 29). Согласие с офертой не отмечено — ведёт к нему, иначе отправляет заказ.
 */
export function CartMobileBar({ label, sum, action, busy }: Props) {
  const bar = useRef<HTMLDivElement>(null)
  const [empty, setEmpty] = useState(true)

  // Поля покупателя живут в самой форме, слушатели — в состоянии корзины: проверяем и после ввода, и
  // после каждой перерисовки (добавили место — появились новые пустые поля).
  useEffect(() => {
    const form = bar.current?.closest('form')
    if (!form) return
    const check = () => setEmpty(emptyField(form) !== null)
    check()
    form.addEventListener('input', check)
    form.addEventListener('change', check)
    return () => {
      form.removeEventListener('input', check)
      form.removeEventListener('change', check)
    }
  })

  return (
    <div ref={bar} className={styles.bar} data-bottom-bar>
      <span className={styles.text}>
        <span className={styles.label}>{label}</span>
        {sum !== null && <span className={styles.sum}>{formatKzt(sum)}</span>}
      </span>
      <button
        type="button"
        className={styles.go}
        disabled={busy}
        onClick={(event) => {
          const form = event.currentTarget.closest('form')
          if (form && !focusFirstEmpty(form)) form.requestSubmit()
        }}
      >
        {empty ? 'Заполнить данные' : busy ? 'Подождите…' : action}
      </button>
    </div>
  )
}
