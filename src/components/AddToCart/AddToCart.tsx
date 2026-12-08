'use client'

import { Check, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { useState } from 'react'
import { CART_MAX_LINES, cartKey } from '@/domain/cart.mjs'
import { trackCourse } from '@/lib/courseEvent'
import { Button } from '../Button/Button'
import { useCartStore } from '../CartProvider/CartProvider'
import styles from './AddToCart.module.css'

type Props = {
  course: string
  /** Запуск; null — заявка без даты. */
  launch: number | null
  label?: string
  variant?: 'primary' | 'outline'
  size?: 'md' | 'sm' | 'lg'
  block?: boolean
  /** Как платить в корзине сразу: «Забронировать место» кладёт с бронью (остаток — до старта). */
  mode?: 'full' | 'booking'
}

/**
 * «В корзину»: кладёт курс (запуск, одно место) в корзину браузера и считает нажатие. Уже в корзине —
 * вместо кнопки ссылка «В корзине — перейти», чтобы не положить дважды и сразу видеть, куда идти.
 */
export function AddToCart({
  course,
  launch,
  label = 'В корзину',
  variant = 'primary',
  size,
  block,
  mode = 'full',
}: Props) {
  const { entries, ready, add } = useCartStore()
  const [full, setFull] = useState(false)
  const key = cartKey({ course, launch })
  const inCart = ready && entries.some((entry) => cartKey(entry) === key)
  if (inCart)
    return (
      <Link
        href="/cart"
        className={`${styles.added} ${size ? styles[size] : ''} ${block ? styles.block : ''}`}
      >
        <Check size={20} strokeWidth={1.75} aria-hidden />
        {size === 'sm' ? 'В корзине' : 'В корзине — перейти'}
      </Link>
    )
  return (
    <span className={`${styles.wrap} ${block ? styles.block : ''}`}>
      <Button
        variant={variant}
        size={size}
        block={block}
        onClick={() => {
          if (!add({ course, launch, seats: 1, mode })) {
            setFull(true)
            return
          }
          trackCourse(course, 'add')
        }}
      >
        {size !== 'lg' && (
          <ShoppingCart size={size === 'sm' ? 16 : 20} strokeWidth={1.75} aria-hidden />
        )}
        {label}
      </Button>
      {full && (
        <span className={styles.full} role="alert">
          В корзине уже {CART_MAX_LINES} курсов — оформите их или уберите лишнее.
        </span>
      )}
    </span>
  )
}
