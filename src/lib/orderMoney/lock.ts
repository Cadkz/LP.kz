import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
  type PayloadRequest,
} from 'payload'
import type { Order } from '../../../payload-types'

const options = { overrideAccess: true, depth: 0 } as const

/** Запрос в той же транзакции, что и req (свой SQL рядом с запросами Payload). */
export async function sqlIn(payload: Payload, req: PayloadRequest) {
  const adapter = payload.db as unknown as PostgresAdapter
  const id = await req.transactionID
  const session = id ? adapter.sessions?.[id] : undefined
  if (!session) throw new Error('Нет транзакции базы данных')
  return session.db
}

/** Строка заказа под замком до конца транзакции: второе нажатие и ответ банка ждут своей очереди. */
export async function lockOrder(payload: Payload, req: PayloadRequest, id: number) {
  const db = await sqlIn(payload, req)
  await db.execute(sql`select id from orders where id = ${id} for update`)
}

/**
 * Изменение денег по заказу: транзакция, замок на заказе, свежая запись. Всё, что внутри `work`,
 * сохраняется вместе или не сохраняется вовсе. Заказа нет — null.
 */
export async function withOrder<T>(
  payload: Payload,
  id: number,
  work: (order: Order, req: PayloadRequest) => Promise<T>,
): Promise<T | null> {
  const req = await createLocalReq({}, payload)
  const owner = await initTransaction(req)
  try {
    await lockOrder(payload, req, id)
    const order = await payload.findByID({
      collection: 'orders',
      id,
      disableErrors: true,
      req,
      ...options,
    })
    const result = order ? await work(order, req) : null
    if (owner) await commitTransaction(req)
    return result
  } catch (error) {
    if (owner) await killTransaction(req)
    throw error
  }
}
