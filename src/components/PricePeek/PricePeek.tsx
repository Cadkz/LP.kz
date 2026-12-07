'use client'

import { useState } from 'react'
import { bookingTerms } from '@/domain/cart.mjs'
import type { CourseOffer } from '@/lib/catalog'
import { trackCourse } from '@/lib/courseEvent'
import { formatKzt } from '@/lib/format'
import { AddToCart } from '../AddToCart/AddToCart'
import styles from './PricePeek.module.css'

type Props = { course: string; offer: CourseOffer }

/**
 * «Узнать цену» на странице курса (решение 07.12): цена открывается сразу по нажатию, без формы
 * и телефона, рядом — рассрочка и бронь. Сайт считает: открыли курс → узнали цену → в корзину.
 */
export function PricePeek({ course, offer }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className={styles.box}>
      <div className={styles.row}>
        <span className={styles.label}>Стоимость за слушателя</span>
        {open ? (
          <span className={styles.price}>{formatKzt(offer.price)}</span>
        ) : (
          <button
            type="button"
            className={styles.peek}
            onClick={() => {
              setOpen(true)
              trackCourse(course, 'peek')
            }}
          >
            Узнать цену
          </button>
        )}
      </div>
      {open && offer.monthly && offer.months && (
        <p className={styles.muted}>
          или {formatKzt(offer.monthly)} в месяц, рассрочка Kaspi на {offer.months} мес.
        </p>
      )}
      {open && offer.booking && (
        <p className={styles.booking}>
          Можно забронировать место за {formatKzt(offer.booking)}. {bookingTerms(offer.cancelDays)}
        </p>
      )}
      <AddToCart course={course} launch={offer.launchId} block />
    </div>
  )
}
