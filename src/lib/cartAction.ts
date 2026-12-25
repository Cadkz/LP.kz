import type { CartMethod } from '@/domain/cartOrder.mjs'

type Input = {
  method: CartMethod
  /** Есть курсы, за которые платят. */
  paid: boolean
  payNow: number
  cardOnline: boolean
  invoiceReady: boolean
  /** Выбрана бронь. */
  booking: boolean
}

/**
 * Что делает главная кнопка корзины — действием выбранного способа (аудит 15.12.2026). `long` — в
 * итоге заказа, `short` — в полосе внизу экрана на телефоне (аудит 25.12.2026, № 29).
 */
export function cartAction({ method, paid, payNow, cardOnline, invoiceReady, booking }: Input) {
  if (!paid) return { long: 'Отправить заявку', short: 'Отправить' }
  if (payNow > 0) {
    if (method === 'card' && cardOnline)
      return booking
        ? { long: 'Забронировать за', short: 'Забронировать', sum: true }
        : { long: 'Оплатить', short: 'Оплатить', sum: true }
    if (method === 'kaspi') return { long: 'Получить счёт в Kaspi.kz', short: 'Получить счёт' }
    if (method === 'kaspi-credit') return { long: 'Оформить рассрочку', short: 'Оформить' }
    if (method === 'invoice' && invoiceReady)
      return { long: 'Получить счёт на оплату', short: 'Получить счёт' }
  }
  return { long: 'Оформить заказ', short: 'Оформить' }
}
