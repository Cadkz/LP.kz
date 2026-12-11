import { toBitrix24Lead } from '@/domain/bitrix24.mjs'
import { toBitrix24Deal, toBitrix24DealRows } from '@/domain/bitrix24Deal.mjs'
import { paymentComment, toBitrix24PaymentTodo } from '@/domain/bitrix24Payment.mjs'
import { type CrmGateway, isCrmDeal, isCrmPayment } from '@/domain/integrations'

/**
 * Тестовый адаптер Битрикс24 (как на cad.kz). Собирает запрос так, как отправил бы его в CRM,
 * чтобы ошибки сопоставления полей находились сразу, но ничего не отправляет: сетевых вызовов нет.
 * Результат всегда честный — не отправлено, а не успех.
 */
export const bitrix24TestGateway: CrmGateway = {
  async deliver(item) {
    if (isCrmDeal(item)) {
      toBitrix24Deal(item, {})
      toBitrix24DealRows(item)
    } else if (isCrmPayment(item)) {
      paymentComment(item)
      toBitrix24PaymentTodo(item, { dealId: '1', now: new Date() })
    } else toBitrix24Lead(item)
    return { status: 'not-sent-demo' }
  },
  async find() {
    return null
  },
}
