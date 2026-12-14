import type { Payload } from 'payload'
import type { Order } from '../../../payload-types'
import { orderLessons } from './lessons'

/**
 * Оплачено картой на сайте — свободных мест у запуска меньше на число мест в заказе (если менеджер
 * вписывал свободные места). Ошибка здесь оплату не ломает: места поправит менеджер.
 */
export async function takeSeats(payload: Payload, order: Order) {
  try {
    for (const { item, launch } of await orderLessons(payload, order)) {
      if (typeof launch.seatsFree !== 'number') continue
      await payload.update({
        collection: 'launches',
        id: launch.id,
        data: { seatsFree: Math.max(0, launch.seatsFree - item.seats) },
        overrideAccess: true,
        depth: 0,
      })
    }
  } catch (error) {
    console.error('Не удалось уменьшить свободные места после оплаты', error)
  }
}
