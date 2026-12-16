import type { Payload } from 'payload'
import { enrollOrder } from '../cabinet/enroll'
import { syncSeats } from './seats'

/**
 * После любой перемены денег по заказу (карта, отметка менеджера, отмена, закрытие): свободные места
 * запусков и ученики в группах личного кабинета. Оба шага сами ловят свои ошибки — оплату не ломают.
 */
export async function syncPlaces(payload: Payload, orderId: number) {
  await syncSeats(payload, orderId)
  await enrollOrder(payload, orderId)
}
