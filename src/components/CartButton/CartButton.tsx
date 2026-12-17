'use client'

import Link from 'next/link'
import { useCartStore } from '../CartProvider/CartProvider'
import { BasketIcon } from '../icons/icons'
import styles from './CartButton.module.css'

const courseWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'курс'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? 'курса'
      : 'курсов'

/** Значок корзины в шапке, рядом с WhatsApp: число курсов в корзине (если есть). */
export function CartButton() {
  const { entries, ready } = useCartStore()
  const count = ready ? entries.length : 0
  return (
    <Link
      href="/cart"
      className={styles.cart}
      aria-label={count ? `Корзина: ${count} ${courseWord(count)}` : 'Корзина'}
    >
      <BasketIcon size={24} />
      {count > 0 && (
        <span className={styles.count} aria-hidden>
          {count}
        </span>
      )}
    </Link>
  )
}
