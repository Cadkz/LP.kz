'use client'

import { Coins } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { bookingShort } from '@/domain/cart.mjs'
import type { CourseOffer } from '@/lib/catalog'
import { trackCourse } from '@/lib/courseEvent'
import { formatKzt } from '@/lib/format'
import { AddToCart } from '../AddToCart/AddToCart'
import styles from './CoursePrice.module.css'

type Props = { course: string; offer: CourseOffer }

/**
 * Цена на странице курса (решение владельца 08.12, по образцу приложений с бонусами): сразу, без
 * кнопки «Показать цену». Крупно — цена (в неё входит наценка рассрочки), под ней серым — платёж
 * в месяц, ниже — «от … с учётом бонусов» для оплаты без рассрочки и одна строка про бронь.
 * Подробности (условия брони, способы оплаты) — в корзине. Счётчик «Увидели цену» — когда блок
 * цены показался на экране (раз за сеанс на курс).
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
      <div className={styles.head}>
        <span className={styles.label}>Стоимость за слушателя</span>
        <span className={styles.price}>{formatKzt(offer.price)}</span>
      </div>
      {offer.monthly && offer.months && (
        <p className={styles.monthly}>
          или {formatKzt(offer.monthly)} в месяц — рассрочка Kaspi на {offer.months} мес.
        </p>
      )}
      {offer.bonus > 0 && (
        <div className={styles.bonus}>
          <Coins size={20} strokeWidth={1.75} aria-hidden className={styles.coin} />
          <p className={styles.bonusText}>
            <span className={styles.from}>от {formatKzt(offer.base)} с учётом бонусов</span>
            <span className={styles.bonusNote}>
              Без рассрочки — вернём {formatKzt(offer.bonus)} бонусами на следующие курсы
            </span>
          </p>
        </div>
      )}
      {offer.booking && (
        <p className={styles.booking}>
          Бронь места — {formatKzt(offer.booking)}, остаток до старта.{' '}
          <span className={styles.muted}>{bookingShort(offer.cancelDays)}.</span>
        </p>
      )}
      <AddToCart course={course} launch={offer.launchId} block />
    </div>
  )
}
