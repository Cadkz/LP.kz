/**
 * Заявка для CRM — снимок, который лежит в очереди передачи (`crm-deliveries`) и уходит лидом
 * в Битрикс24. Собирается `toCrmLead` (src/domain/courseRequest.mjs) один раз при сохранении
 * заявки: повтор отправки шлёт ровно то же, что видел клиент.
 */
export type CrmLead = {
  idempotencyKey: string
  orderNumber: string
  kind: 'signup' | 'reserve' | 'corporate' | 'question'
  kindLabel: string
  /** Название курса; у общего вопроса — null. */
  course: string | null
  launch: { code: string | null; period: string; format: string; price: number | null } | null
  /** Мест (запись, резерв) или человек в группе (корпоративный запуск). */
  seats: number | null
  contact: { name: string; phone: string; email?: string }
  company: string | null
  comment: string | null
  /** Резерв: клиент подписан на письмо об открытии записи. */
  subscribed: boolean
  consent: { accepted: true; at: string; version: string }
  source: { button: string; page: string | null }
  /** Сумма лида в тенге строкой; '0' — цены нет. */
  totalKzt: string
}

/**
 * Заказ для CRM (этап 4) — снимок для сделки в Битрикс24. Собирается `toCrmDeal`
 * (src/lib/order.ts) один раз при сохранении заказа: повтор отправки шлёт ровно то, что видел клиент.
 */
export type CrmDeal = {
  entity: 'deal'
  idempotencyKey: string
  orderNumber: string
  course: string
  launch: { code: string | null; period: string; format: string; price: number }
  seats: number
  /** Сумма сделки в тенге строкой. */
  totalKzt: string
  payment: {
    method: 'kaspi' | 'kaspi-credit' | 'card' | 'invoice'
    label: string
    /** Рассрочка Kaspi: срок и платёж в месяц (считает сервер). */
    months: number | null
    monthly: number | null
  }
  buyer: {
    type: 'person' | 'company'
    name: string
    phone: string
    email: string
    company: string | null
    bin: string | null
    address: string | null
  }
  listeners: { name: string; phone: string; email: string }[]
  comment: string | null
  consent: { accepted: true; at: string; version: string }
  source: { button: string; page: string | null }
  /** Ссылка на счёт PDF (только у счёта организации, если реквизиты готовы). */
  invoiceUrl: string | null
}

/** Что лежит в очереди передачи: лид (заявка) или сделка (заказ). */
export type CrmItem = CrmLead | CrmDeal

export function isCrmDeal(item: CrmItem): item is CrmDeal {
  return 'entity' in item && item.entity === 'deal'
}

export interface CrmGateway {
  deliver(item: CrmItem): Promise<{ status: 'not-sent-demo' | 'sent'; externalId?: string }>
  /**
   * Ищет уже созданный лид или сделку по ключу. Нужен после неясного итога, чтобы не создать дубль.
   */
  find?(idempotencyKey: string, entity?: 'lead' | 'deal'): Promise<{ externalId: string } | null>
}
