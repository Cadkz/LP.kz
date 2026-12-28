import { sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'
import { placeHeld } from '@/domain/orderMoney.mjs'
import { byItem, seatPlan, type Taken } from '@/domain/orderPlaces.mjs'
import type { Order } from '../../../payload-types'
import { sqlIn, withOrder } from '../orderMoney/lock'

const options = { overrideAccess: true, depth: 0 } as const

/** Сколько мест снято у групп за заказ; null — ещё не снимали. */
const takenOf = (order: Order) =>
  Array.isArray(order.seatsTaken) ? (order.seatsTaken as Taken[]) : null

/** Снятые места по строкам заказа — считать до того, как строки поменялись. */
export const takenByItem = (order: Order) => {
  const taken = takenOf(order)
  return taken && byItem(taken, order.items ?? [])
}

/**
 * Свободные места групп по заказу: вернуть лишнее, занять новое. Внутри транзакции с замком на заказе;
 * возвращает, что запомнить в заказе. Группы трогаем по порядку номеров: два перевода навстречу друг
 * другу не ждут один другого вечно. Снимаем только у групп, где места вписаны, и не ниже нуля.
 */
export async function applySeats(
  payload: Payload,
  req: PayloadRequest,
  order: Order,
  taken: Taken[] | null,
): Promise<Taken[] | null> {
  const hold = placeHeld(order)
  const plan = seatPlan(taken, order.items ?? [], hold)
  const db = await sqlIn(payload, req)
  const next: Taken[] = [...plan.keep]
  const steps = [
    ...plan.free.map((row) => ({ ...row, free: true, item: '' })),
    ...plan.take.map((row) => ({ ...row, free: false })),
  ].sort((a, b) => a.launch - b.launch)
  for (const { launch, seats, free, item } of steps) {
    if (free) {
      await db.execute(sql`
        update launches set seats_free = seats_free + ${seats}
        where id = ${launch} and seats_free is not null`)
      continue
    }
    const { rows } = await db.execute(sql`
      with old as (select id, seats_free from launches where id = ${launch} for update)
      update launches set seats_free = greatest(0, old.seats_free - ${seats})
      from old where launches.id = old.id and old.seats_free is not null
        and launches.status <> 'cancelled'
      returning least(old.seats_free, ${seats}) as seats`)
    next.push({ item, launch, seats: Number((rows[0] as { seats?: unknown })?.seats ?? 0) })
  }
  return hold ? next : null
}

/**
 * Свободные места групп по деньгам заказа: пришли деньги (картой или отметкой менеджера) — мест меньше
 * на число мест в заказе; отметку отменили, заказ закрыли или клиент отказался — места возвращаются.
 * Помним, сколько сняли: доплата и повторный вызов второй раз ничего не меняют. Ошибка здесь оплату не
 * ломает.
 */
export async function syncSeats(payload: Payload, orderId: number) {
  try {
    await withOrder(payload, orderId, async (order, req) => {
      const taken = takenOf(order)
      const next = await applySeats(payload, req, order, taken)
      if (JSON.stringify(next) === JSON.stringify(taken)) return
      await payload.update({
        collection: 'orders',
        id: order.id,
        data: { seatsTaken: next },
        req,
        ...options,
      })
    })
  } catch (error) {
    console.error('Не удалось поправить свободные места по заказу', error)
  }
}
