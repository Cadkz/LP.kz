/**
 * Заявка для CRM — снимок, который лежит в очереди передачи (`crm-deliveries`) и уходит лидом
 * в Битрикс24. Собирается `toCrmLead` (src/domain/courseRequest.mjs) один раз при сохранении
 * заявки: повтор отправки шлёт ровно то же, что видел клиент.
 */
export type CrmLead = {
  idempotencyKey: string
  orderNumber: string
  kind: 'signup' | 'reserve' | 'corporate' | 'question' | 'program' | 'abandoned'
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
  /** Незаконченная корзина — null: отметки о согласии ещё не было. */
  consent: { accepted: true; at: string; version: string } | null
  source: { button: string; page: string | null }
  /** Сумма лида в тенге строкой; '0' — цены нет. */
  totalKzt: string
  /**
   * Заявка из чата с Лайни: что она собрала для менеджера (курс, сколько человек, почта…) и вся
   * переписка — её клиент видел в окне чата. В старых снимках очереди поля нет.
   */
  chat?: {
    summary: { title: string; value: string }[]
    messages: { role: 'user' | 'assistant'; content: string }[]
  }
  /** Строки для менеджера (брошенная корзина: WhatsApp, ссылка на корзину). В старых снимках нет. */
  details?: string[]
}

/** Строка заказа для сделки: курс, путь, места, деньги, слушатели. Считает сервер. */
export type CrmDealLine = {
  course: string
  /** pay — оплата сразу, confirm — после подтверждения, reserve — резерв, request — без даты. */
  path: 'pay' | 'confirm' | 'reserve' | 'request'
  launch: { code: string | null; period: string; format: string } | null
  seats: number
  /** Цена за слушателя; у заявки без даты — null. */
  price: number | null
  mode: 'full' | 'booking'
  /** Платить по строке (сразу или после подтверждения); у брони — бронь. Остаток — до старта. */
  due: number
  rest: number
  /** Рассрочка Kaspi по строке, если выбрана. */
  installment: { months: number; monthly: number; total: number } | null
  /** Бонусы на следующие курсы (оплата без рассрочки, 08.12); в старых снимках поля нет. */
  bonus?: number
  listeners: { name: string; phone: string; email: string }[]
}

/**
 * Заказ для CRM (этап 4, с 07.12 — из корзины) — снимок для сделки в Битрикс24. Собирается
 * `toCrmDeal` (src/lib/cart.ts) один раз при сохранении заказа: повтор отправки шлёт ровно то, что
 * видел клиент. В очереди могут лежать снимки прежнего вида (один курс: `course`, `launch`,
 * `seats`, `listeners` вместо `lines`) — bitrix24Deal.mjs понимает оба.
 */
export type CrmDeal = {
  entity: 'deal'
  idempotencyKey: string
  orderNumber: string
  lines: CrmDealLine[]
  /** Сумма сделки (полная стоимость оплачиваемых курсов) в тенге строкой. */
  totalKzt: string
  /** К оплате сразу, после подтверждения, остаток по броням до старта. */
  totals: { payNow: number; afterConfirm: number; rest: number; bonus?: number }
  payment: {
    method: 'kaspi' | 'kaspi-credit' | 'card' | 'invoice' | 'none'
    label: string
    /** Прежний вид: рассрочка одного курса. В новом — у строк. */
    months?: number | null
    monthly?: number | null
  }
  /** Оплата картой на сайте подключена (этап 5); нет — менеджер шлёт ссылку сам. */
  cardOnline: boolean
  buyer: {
    type: 'person' | 'company'
    name: string
    phone: string
    /** Пусто — не указана (корзина только с заявками без дат, 14.12). */
    email: string
    company: string | null
    bin: string | null
    address: string | null
  }
  comment: string | null
  consent: { accepted: true; at: string; version: string }
  source: { button: string; page: string | null }
  /** Ссылка на счёт PDF (организации, если реквизиты готовы и есть что оплатить сразу). */
  invoiceUrl: string | null
  /** Промокод и скидка по нему за весь заказ (14.12); в старых снимках нет. */
  promo?: { code: string; discount: number }
}

/**
 * Оплата картой подтверждена банком (этап 5) — отметка в сделке заказа: запись в ленте, дело
 * менеджеру и, если заданы коды BITRIX24_DEAL_PAID_STAGE и _FULL_STAGE, стадия. Сделка ищется
 * по ключу заказа (`dealKey`): если её ещё нет в Битрикс24, очередь повторит позже.
 */
export type CrmPayment = {
  entity: 'payment'
  /** Ключ записи очереди: ключ заказа + номер платежа. */
  idempotencyKey: string
  /** Ключ заказа — по нему в Битрикс24 находится сделка (ORIGIN_ID). */
  dealKey: string
  orderNumber: string
  /**
   * paid — оплачено; mismatch — банк сообщил об оплате, но сумма не совпала (проверить);
   * cancelled и refunded — менеджер отменил свою отметку (ошибка или деньги вернули клиенту);
   * kaspi — денег нет: картой не вышло, клиент просит счёт в Kaspi.kz (28.12.2026);
   * transfer — деньги прежние, человека перевели в другую группу: что поменялось — в `note`.
   */
  state: 'paid' | 'mismatch' | 'cancelled' | 'refunded' | 'kaspi' | 'transfer'
  amount: number
  invoiceId: string
  cardMask: string | null
  reference: string | null
  at: string
  /** Тестовый контур банка: денег за оплатой нет. */
  test: boolean
  note: string | null
  /** Отметил менеджер (Kaspi, рассрочка, счёт) — 15.12.2026; нет — оплата картой. */
  manual?: CrmManualMark
  /** Оплата картой: первые деньги по заказу; false — остаток после брони. */
  first?: boolean
  /** Сколько осталось по заказу после этого платежа (с 23.12.2026). */
  left?: number
}

export type CrmManualMark = {
  by: string
  method: string
  /** Первые деньги по заказу: ставим дело «подтвердить места» и двигаем стадию. */
  first: boolean
  total: number
  left: number
  /** Бонусы клиенту — только когда заказ оплачен полностью; 0 — не положены. */
  bonus: number
  /** Отменили запись о возврате (ошиблись), а не отметку об оплате. */
  undone?: boolean
}

/** Что лежит в очереди передачи: лид (заявка), сделка (заказ) или оплата по заказу. */
export type CrmItem = CrmLead | CrmDeal | CrmPayment

export function isCrmDeal(item: CrmItem): item is CrmDeal {
  return 'entity' in item && item.entity === 'deal'
}

export function isCrmPayment(item: CrmItem): item is CrmPayment {
  return 'entity' in item && item.entity === 'payment'
}

export interface CrmGateway {
  deliver(item: CrmItem): Promise<{ status: 'not-sent-demo' | 'sent'; externalId?: string }>
  /**
   * Ищет уже созданный лид или сделку по ключу. Нужен после неясного итога, чтобы не создать дубль.
   */
  find?(idempotencyKey: string, entity?: 'lead' | 'deal'): Promise<{ externalId: string } | null>
}
