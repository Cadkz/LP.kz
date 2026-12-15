'use client'

import { Check, ShoppingCart } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { CART_MAX_LINES, cartKey } from '@/domain/cart.mjs'
import { trackCourse } from '@/lib/courseEvent'
import { Button, ButtonLink } from '../Button/Button'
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
  /** С чем положить в корзину: «Записаться на курс» кладёт с бронью — в корзине можно выбрать всю сумму. */
  mode?: 'full' | 'booking'
  /** Курс уже в корзине: главная кнопка страницы — красная «Перейти к оформлению», а не метка. */
  checkout?: string
}

/**
 * «Записаться»: кладёт курс (запуск, одно место) в корзину браузера, считает нажатие и сразу
 * открывает корзину (аудит 14.12: обычно берут один курс, искать корзину не нужно). Уже в корзине —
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
  checkout,
}: Props) {
  const { entries, ready, add } = useCartStore()
  const router = useRouter()
  const [full, setFull] = useState(false)
  const key = cartKey({ course, launch })
  const inCart = ready && entries.some((entry) => cartKey(entry) === key)
  if (inCart && checkout)
    return (
      <ButtonLink href="/cart" size={size} block={block}>
        {checkout}
      </ButtonLink>
    )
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
          router.push('/cart')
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
