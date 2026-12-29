import Link from 'next/link'
import type { SameOrder } from '@/lib/sameOrder'
import styles from './CartSame.module.css'

type Props = {
  order: SameOrder
  /** В корзине несколько курсов — называем, какой из них уже оформлен. */
  named: boolean
}

/** «Вы уже оформили этот курс» (аудит 28.12.2026, № 14): подсказка у кнопки, оформить ещё раз можно. */
export function CartSame({ order, named }: Props) {
  const several = order.courses.length > 1
  const what = named
    ? `${several ? 'курсы' : 'курс'} ${order.courses.map((title) => `«${title}»`).join(', ')}`
    : 'этот курс'
  return (
    <p className={styles.note}>
      {order.application ? `Вы уже оставили заявку на ${what}` : `Вы уже оформили ${what}`}{' '}
      {order.date.replaceAll(' ', '\u00a0')}.{' '}
      <Link href={order.href}>{order.application ? 'Посмотреть заявку' : 'Посмотреть заказ'}</Link>.
      Нужны ещё места — просто продолжайте.
    </p>
  )
}
