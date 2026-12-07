'use client'

import { Check, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { BOOKING_DEFAULTS } from '@/domain/cart.mjs'
import { formatKzt } from '@/lib/format'
import { Button } from '../Button/Button'
import styles from './PricePeek.module.css'

type Props = {
  price: number
  /** Платёж в месяц по рассрочке Kaspi (сервер), если есть. */
  monthly: number | null
  months: number | null
  /** Бронь за место (сервер), если есть. */
  booking: number | null
  cartHref: string
}

/**
 * «Узнать цену» на странице курса (решение 07.12): цена открывается сразу по нажатию, без формы
 * и телефона; сайт считает просмотры курса → нажатия → «В корзину». Счётчик подключается вместе
 * с корзиной; здесь — вид.
 */
export function PricePeek({ price, monthly, months, booking, cartHref }: Props) {
  const [open, setOpen] = useState(false)
  const [added, setAdded] = useState(false)
  return (
    <div className={styles.box}>
      <div className={styles.row}>
        <span className={styles.label}>Стоимость за слушателя</span>
        {open ? (
          <span className={styles.price}>{formatKzt(price)}</span>
        ) : (
          <button type="button" className={styles.peek} onClick={() => setOpen(true)}>
            Узнать цену
          </button>
        )}
      </div>
      {open && monthly && months && (
        <p className={styles.muted}>
          или {formatKzt(monthly)} в месяц, рассрочка Kaspi на {months} мес.
        </p>
      )}
      {open && booking && (
        <p className={styles.booking}>
          Забронировать место — {formatKzt(booking)}. Бронь входит в стоимость курса, отмена без
          потерь — за {BOOKING_DEFAULTS.cancelDays} дней до старта.
        </p>
      )}
      {added ? (
        <Link href={cartHref} className={styles.added}>
          <Check size={20} strokeWidth={1.75} aria-hidden />
          Курс в корзине — перейти
        </Link>
      ) : (
        <Button block onClick={() => setAdded(true)}>
          <ShoppingCart size={20} strokeWidth={1.75} aria-hidden />В корзину
        </Button>
      )}
    </div>
  )
}
