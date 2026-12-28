import type { Payload, PayloadRequest } from 'payload'
import type { CrmPayment } from '@/domain/integrations'
import type { Order } from '../../../payload-types'

/** Запись в ленту сделки: человека перевели в другую группу. В той же транзакции, что и перевод. */
export async function queueTransfer(
  payload: Payload,
  req: PayloadRequest,
  order: Order,
  transferId: string,
  note: string,
) {
  const key = `${order.idempotencyKey}:transfer:${transferId}`
  const snapshot: CrmPayment = {
    entity: 'payment',
    idempotencyKey: key,
    dealKey: order.idempotencyKey,
    orderNumber: order.number,
    state: 'transfer',
    amount: 0,
    invoiceId: `перевод ${transferId.slice(0, 8)}`,
    cardMask: null,
    reference: null,
    at: new Date().toISOString(),
    test: order.mode === 'demo',
    note,
  }
  await payload.create({
    collection: 'crm-deliveries',
    data: { idempotencyKey: key, state: 'pending', attempts: 0, snapshot: { ...snapshot } },
    req,
    overrideAccess: true,
    depth: 0,
  })
  return key
}
