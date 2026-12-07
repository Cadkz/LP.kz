import { randomUUID } from 'node:crypto'
import type { CrmDeal } from '@/domain/integrations'
import type { Bitrix24Reply } from './bitrix24Run'
import { bitrix24Client } from './crm/gateway'

/** Тестовый заказ из корзины: организация, курс на 2 места по 1 000 ₸ со счётом и курс в резерве. */
function testDeal(): CrmDeal {
  const key = randomUUID()
  return {
    entity: 'deal',
    idempotencyKey: key,
    orderNumber: `TEST-${key.slice(0, 8).toUpperCase()}`,
    lines: [
      {
        course: 'Проверочный курс',
        path: 'pay',
        launch: { code: 'TEST', period: '1–5 марта', format: 'онлайн в Zoom' },
        seats: 2,
        price: 1000,
        mode: 'full',
        due: 2000,
        rest: 0,
        installment: null,
        listeners: [
          { name: 'Проверка Первый', phone: '+77000000001', email: 'one@l-p.kz' },
          { name: 'Проверка Второй', phone: '+77000000002', email: 'two@l-p.kz' },
        ],
      },
      {
        course: 'Проверочный курс в резерве',
        path: 'reserve',
        launch: { code: 'TEST-R', period: '1–5 июня', format: 'очно в учебном центре' },
        seats: 1,
        price: 1000,
        mode: 'full',
        due: 0,
        rest: 0,
        installment: null,
        listeners: [],
      },
    ],
    totalKzt: '2000',
    totals: { payNow: 2000, afterConfirm: 0, rest: 0 },
    payment: { method: 'invoice', label: 'Счёт на оплату' },
    cardOnline: false,
    buyer: {
      type: 'company',
      name: 'Проверка сайта',
      phone: '+77000000000',
      email: 'test@l-p.kz',
      company: 'ТОО «Проверка сайта»',
      bin: '061040001127',
      address: 'г. Астана',
    },
    comment:
      'Это проверка связи сайта l-p.kz с Битрикс24. Сделку, контакт и компанию можно удалить.',
    consent: { accepted: true, at: new Date().toISOString(), version: 'test' },
    source: { button: 'Админка: тестовая сделка', page: '/admin/bitrix24' },
    invoiceUrl: null,
  }
}

/**
 * «Отправить тестовую сделку»: контакт, компания, сделка с двумя строками курсов и поиск по ключу —
 * так проверяются права вебхука на сделки и защита от дублей. Сделка помечена «ТЕСТ сайта».
 */
export async function sendTestDeal(): Promise<Bitrix24Reply> {
  const client = bitrix24Client()
  if (!client)
    return { ok: false, status: 409, error: 'Битрикс24 не подключён: нет BITRIX24_WEBHOOK_URL.' }
  const deal = testDeal()
  try {
    const result = await client.deliver(deal)
    const id = result.externalId ?? ''
    const again = await client.deliver(deal)
    return {
      ok: true,
      message: 'Тестовая сделка отправлена.',
      link: client.dealUrl(id),
      details: [
        `Сделка №${id}: две строки — «Проверочный курс» (2 места по 1 000 ₸) и курс в резерве; компания и контакт привязаны.`,
        again.externalId === id
          ? 'Повторная отправка нашла ту же сделку: дублей при обрыве связи не будет.'
          : 'Внимание: повтор создал вторую сделку. Сообщите разработчику.',
      ],
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'неизвестная ошибка'
    return { ok: false, status: 502, error: message.slice(0, 300) }
  }
}
