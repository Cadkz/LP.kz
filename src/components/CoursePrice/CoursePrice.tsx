'use client'

import { useEffect, useRef } from 'react'
import { bookingShort } from '@/domain/cart.mjs'
import { dayText } from '@/domain/courseSchedule.mjs'
import { seatsHint } from '@/domain/launchOffer.mjs'
import type { CourseOffer } from '@/lib/catalog'
import { trackCourse } from '@/lib/courseEvent'
import { formatKzt } from '@/lib/format'
import { AddToCart } from '../AddToCart/AddToCart'
import styles from './CoursePrice.module.css'

type Props = { course: string; offer: CourseOffer }

/** «20 декабря» — день окончания ранней цены. */
const dayLabel = (day: string) => dayText(day, '')

/**
 * Цена в карточке покупки курса (макет `Line-Practice_price-card_UX.docx`, 08.12): крупная цена
 * отдельной строкой (наценка рассрочки в ней), под ней платёж в месяц, плашка — сколько вернём
 * бонусами (выгода, а не вторая цена «от …»), красная «Записаться на курс» (кладёт в корзину с
 * бронью и открывает корзину, 14.12) и две строки про бронь: её можно внести вместо всей суммы. Счётчик «Увидели цену» — когда цена показалась на экране.
 */
export function CoursePrice({ course, offer }: Props) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const node = box.current
    if (!node || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        trackCourse(course, 'peek')
        observer.disconnect()
      },
      { threshold: 0.6 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [course])

  return (
    <div ref={box} className={styles.box}>
      <div className={styles.cost}>
        <span className={styles.label}>Стоимость обучения за 1 человека</span>
        <span className={styles.price}>{formatKzt(offer.price)}</span>
        {offer.regularPrice && offer.earlyUntil && (
          <span className={styles.early}>
            Ранняя цена до {dayLabel(offer.earlyUntil)}, потом{' '}
            <s className={styles.regular}>{formatKzt(offer.regularPrice)}</s>
          </span>
        )}
        {seatsHint(offer.seatsLeft) && (
          <span className={styles.seats}>{seatsHint(offer.seatsLeft)}</span>
        )}
        {offer.monthly && offer.months && (
          <span className={styles.monthly}>
            <strong>{formatKzt(offer.monthly)}/мес.</strong> Kaspi · {offer.months} месяцев
          </span>
        )}
      </div>
      {offer.bonus > 0 && (
        <p className={styles.bonus}>
          <strong className={styles.bonusSum}>{formatKzt(offer.bonus)} вернём бонусами</strong>
          <span className={styles.bonusNote}>При оплате без рассрочки, на следующие курсы</span>
        </p>
      )}
      <div className={styles.buy}>
        <AddToCart
          course={course}
          launch={offer.launchId}
          label="Записаться на курс"
          mode={offer.booking ? 'booking' : 'full'}
          size="lg"
          block
        />
        {offer.booking && (
          <p className={styles.booking}>
            <strong>Можно внести только бронь {formatKzt(offer.booking)}</strong>
            <span className={styles.muted}>{bookingShort(offer.cancelDays)}</span>
          </p>
        )}
      </div>
    </div>
  )
}
