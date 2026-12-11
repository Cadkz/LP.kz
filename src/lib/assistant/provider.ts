import { ANTHROPIC_DEFAULT_MODEL } from '@/domain/anthropicChat.mjs'
import { crmLive } from '../crm/gateway'

/**
 * Режим консультанта:
 * - model — подключена модель Claude: MODEL_API_KEY (ключ рабочего пространства l-p.kz в
 *   Anthropic) и MODEL_PROVIDER=anthropic или пусто;
 * - demo — модели нет, Лайни честно говорит об этом и ищет по каталогу курсов (MODEL_PROVIDER=demo,
 *   а на тестовой копии — и без ключа);
 * - null — консультант выключен: на сайте нет ни кнопки, ни окна.
 */
export type AssistantMode = 'model' | 'demo'

export function assistantMode(): AssistantMode | null {
  const provider = process.env.MODEL_PROVIDER?.trim().toLowerCase() ?? ''
  const key = Boolean(process.env.MODEL_API_KEY?.trim())
  if (provider === 'off') return null
  if (provider === 'demo') return 'demo'
  // Отличие от cad.kz: владелец вписывает только ключ — MODEL_PROVIDER можно не задавать.
  if ((provider === 'anthropic' || !provider) && key) return 'model'
  return process.env.APP_MODE === 'demo' ? 'demo' : null
}

/** Настройки модели из окружения. Ключ отсюда уходит только в заголовок запроса к модели. */
export function modelSettings() {
  return {
    apiKey: process.env.MODEL_API_KEY?.trim() ?? '',
    model: process.env.MODEL_NAME?.trim() || ANTHROPIC_DEFAULT_MODEL,
  }
}

/**
 * Доходят ли заявки из чата до менеджеров: вписан вебхук Битрикс24 (на тестовой копии лиды идут
 * с пометкой «ТЕСТ сайта»). Нет — Лайни не говорит «Ваш вопрос передан».
 */
export function leadsReachManagers() {
  return crmLive()
}
