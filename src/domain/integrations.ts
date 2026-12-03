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

export interface CrmGateway {
  deliver(lead: CrmLead): Promise<{ status: 'not-sent-demo' | 'sent'; externalId?: string }>
  /** Ищет уже созданный лид по ключу заявки. Нужен после неясного итога, чтобы не создать дубль. */
  find?(idempotencyKey: string): Promise<{ externalId: string } | null>
}
