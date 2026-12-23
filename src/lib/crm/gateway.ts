import { createBitrix24Client, parseWebhookUrl } from '@/domain/bitrix24Client.mjs'
import type { CrmGateway } from '@/domain/integrations'
import { bitrix24TestGateway } from './bitrix24Test'

/** Что сказать человеку после отправки формы: передано, в очереди или Битрикс24 не подключён. */
export type CrmState = 'sent' | 'queued' | 'demo'

/** Вебхук вписан и похож на настоящий — заявки уходят в Битрикс24. */
export function crmLive() {
  return Boolean(parseWebhookUrl(process.env.BITRIX24_WEBHOOK_URL))
}

/** Клиент Битрикс24 по настройкам из переменных окружения или null, если вебхука нет. */
export function bitrix24Client() {
  const webhookUrl = process.env.BITRIX24_WEBHOOK_URL
  if (!webhookUrl || !parseWebhookUrl(webhookUrl)) return null
  return createBitrix24Client({
    webhookUrl,
    fetch: globalThis.fetch,
    // Тестовая копия шлёт лиды с пометкой «ТЕСТ сайта», чтобы менеджеры не приняли их за клиентов.
    test: process.env.APP_MODE === 'demo',
    responsibleId: process.env.BITRIX24_RESPONSIBLE_ID?.trim() || undefined,
    // Воронка для сделок с сайта (номер из адреса воронки в Битрикс24); пусто — общая.
    dealCategoryId: process.env.BITRIX24_DEAL_CATEGORY_ID?.trim() || undefined,
    // Стадии сделки после оплаты: первые деньги (бронь) и заказ оплачен полностью. Пусто — не двигать.
    paidStageId: process.env.BITRIX24_DEAL_PAID_STAGE?.trim() || undefined,
    fullStageId: process.env.BITRIX24_DEAL_FULL_STAGE?.trim() || undefined,
  })
}

/** Адаптер очереди: настоящий при вписанном вебхуке, иначе тестовый без сети. */
export function crmGateway(): CrmGateway {
  return bitrix24Client() ?? bitrix24TestGateway
}

/** Что сказать человеку по итогу попытки доставки. */
export function crmState(state: string | null | undefined): CrmState {
  if (state === 'sent') return 'sent'
  return crmLive() ? 'queued' : 'demo'
}
