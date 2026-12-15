import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { placeHeld } from '@/domain/orderMoney.mjs'
import type { Order } from '../../../payload-types'
import { sqlIn, withOrder } from '../orderMoney/lock'
import { orderLessons } from './lessons'

const options = { overrideAccess: true, depth: 0 } as const

/** Сколько мест снято у запусков за заказ; null — ещё не снимали. */
type Taken = { launch: number; seats: number }[]

const takenOf = (order: Order) =>
  Array.isArray(order.seatsTaken) ? (order.seatsTaken as Taken) : null

/**
 * Свободные места запусков по деньгам заказа: пришли деньги (картой или отметкой менеджера) —
 * мест меньше на число мест в заказе, отметку отменили или заказ закрыли — места возвращаются.
 * Снимаем только у запусков, где менеджер вписывал свободные места, и помним, сколько сняли:
 * доплата и повторный вызов второй раз ничего не меняют. Ошибка здесь оплату не ломает.
 */
export async function syncSeats(payload: Payload, orderId: number) {
  try {
    await withOrder(payload, orderId, async (order, req) => {
      const taken = takenOf(order)
      const hold = placeHeld(order)
      if (hold === (taken !== null)) return
      const db = await sqlIn(payload, req)
      const next: Taken = []
      if (hold) {
        for (const { item, launch } of await orderLessons(payload, order, req)) {
          const { rows } = await db.execute(sql`
            with old as (select id, seats_free from launches where id = ${launch.id} for update)
            update launches set seats_free = greatest(0, old.seats_free - ${item.seats})
            from old where launches.id = old.id and old.seats_free is not null
            returning least(old.seats_free, ${item.seats}) as seats`)
          const seats = Number((rows[0] as { seats?: unknown } | undefined)?.seats ?? 0)
          if (seats > 0) next.push({ launch: launch.id, seats })
        }
      } else {
        for (const { launch, seats } of taken ?? [])
          await db.execute(sql`
            update launches set seats_free = seats_free + ${seats}
            where id = ${launch} and seats_free is not null`)
      }
      await payload.update({
        collection: 'orders',
        id: order.id,
        data: { seatsTaken: hold ? next : null },
        req,
        ...options,
      })
    })
  } catch (error) {
    console.error('Не удалось поправить свободные места по заказу', error)
  }
}
