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
 * «Показать цену» на странице курса (решение 07.12): цена открывается сразу по нажатию, без формы
 * и телефона. Ещё до нажатия видно, что есть бронь (сумма) и рассрочка Kaspi; после — цена, платёж
 * в месяц и условия брони. Сайт считает: открыли курс → узнали цену → в корзину.
 */
export function PricePeek({ course, offer }: Props) {
  const [open, setOpen] = useState(false)
  const perks = [
    offer.booking ? `бронь места — ${formatKzt(offer.booking)}` : null,
    offer.monthly && offer.months ? 'рассрочка Kaspi' : null,
  ].filter((perk): perk is string => perk !== null)
  return (
    <div className={styles.box}>
      <div className={styles.row}>
        <span className={styles.label}>Стоимость за слушателя</span>
        {open ? (
          <span className={styles.price}>{formatKzt(offer.price)}</span>
        ) : (
          <span className={styles.peekWrap}>
            <button
              type="button"
              className={styles.peek}
              onClick={() => {
                setOpen(true)
                trackCourse(course, 'peek')
              }}
            >
              Показать цену
            </button>
            <span className={styles.hint}>без регистрации и телефона</span>
          </span>
        )}
      </div>
      {!open && perks.length > 0 && <p className={styles.perks}>Есть {perks.join(' и ')}</p>}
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
