import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'
import type { CrmLead } from '@/domain/integrations'
import { checkOpenings, openingText } from './courseOpening'
import { bitrix24Client, crmGateway } from './crm/gateway'
import { deliverDue } from './crm/outbox'
import { mailConfigured, mailSummary, sendMail } from './mail'

/** Права вебхука: без crm лиды не создать; user — чтобы видеть, от чьего имени он работает. */
const NEEDED_SCOPES = ['crm', 'user'] as const

export const DELIVERY_LABELS: Record<string, string> = {
  sent: 'Отправлено',
  pending: 'Ждёт отправки',
  processing: 'Отправляется',
  failed: 'Ошибка, будет повтор',
  dead: 'Попытки закончились',
  'not-sent-demo': 'Не отправлено: Битрикс24 не подключён',
}

/** Что показать на странице: подключён ли вебхук и почта, состояние очереди передачи. */
export async function loadBitrix24Status(payload: Payload) {
  const client = bitrix24Client()
  const queue = await Promise.all(
    Object.entries(DELIVERY_LABELS).map(async ([state, label]) => {
      const { totalDocs } = await payload.count({
        collection: 'crm-deliveries',
        where: { state: { equals: state } },
        overrideAccess: true,
      })
      return { state, label, count: totalDocs }
    }),
  )
  return {
    connected: Boolean(client),
    host: client?.host ?? null,
    test: process.env.APP_MODE === 'demo',
    responsibleId: process.env.BITRIX24_RESPONSIBLE_ID?.trim() || null,
    mail: mailSummary(),
    queue: queue.filter((row) => row.count > 0),
  }
}

export type Bitrix24Reply =
  | { ok: true; message: string; link?: string; details?: string[] }
  | { ok: false; error: string; status: number }

const NOT_CONNECTED: Bitrix24Reply = {
  ok: false,
  status: 409,
  error:
    'Битрикс24 не подключён: на Vercel нет переменной BITRIX24_WEBHOOK_URL (или адрес не похож на вебхук).',
}

function failure(error: unknown): Bitrix24Reply {
  const message = error instanceof Error ? error.message : 'неизвестная ошибка'
  return { ok: false, status: 502, error: message.slice(0, 300) }
}

/** «Проверить связь»: портал отвечает, какие права у вебхука и чьи они. */
export async function checkBitrix24(): Promise<Bitrix24Reply> {
  const client = bitrix24Client()
  if (!client) return NOT_CONNECTED
  try {
    const info = await client.check()
    const missing = NEEDED_SCOPES.filter((scope) => !info.scopes.includes(scope))
    const details = [
      `Портал: ${info.host}`,
      `Вебхук от имени: ${info.user}${info.admin ? ' (администратор)' : ''}`,
      `Права: ${info.scopes.join(', ') || 'нет'}`,
    ]
    if (missing.length)
      return {
        ok: false,
        status: 409,
        error: `Связь есть, но у вебхука не хватает прав: ${missing.join(', ')}. ${details.join('. ')}.`,
      }
    return { ok: true, message: 'Связь с Битрикс24 есть, прав достаточно.', details }
  } catch (error) {
    return failure(error)
  }
}

/** Тестовый лид: резерв на курс за 1 000 ₸, как будто его оставил посетитель. */
function testLead(): CrmLead {
  const key = randomUUID()
  return {
    idempotencyKey: key,
    orderNumber: `TEST-${key.slice(0, 8).toUpperCase()}`,
    kind: 'reserve',
    kindLabel: 'Проверка связи',
    course: 'Проверочный курс',
    launch: { code: 'TEST', period: '1–5 марта', format: 'онлайн в Zoom', price: 1000 },
    seats: 1,
    contact: { name: 'Проверка сайта', phone: '+77000000000' },
    company: null,
    comment: 'Это проверка связи сайта l-p.kz с Битрикс24. Лид можно удалить.',
    subscribed: false,
    consent: { accepted: true, at: new Date().toISOString(), version: 'test' },
    source: { button: 'Админка: тестовый лид', page: '/admin/bitrix24' },
    totalKzt: '1000',
  }
}

/**
 * «Отправить тестовый лид»: лид с курсом, поиск по ключу и дело «открылась запись» — так
 * проверяются создание, защита от дублей и дело менеджеру. Лид помечен «ТЕСТ сайта».
 */
export async function sendTestLead(): Promise<Bitrix24Reply> {
  const client = bitrix24Client()
  if (!client) return NOT_CONNECTED
  const lead = testLead()
  try {
    const result = await client.deliver(lead)
    const externalId = result.externalId ?? ''
    const found = await client.find(lead.idempotencyKey)
    const details = [
      `Лид №${externalId} создан со строкой «Проверочный курс» за 1 000 ₸.`,
      found?.externalId === externalId
        ? 'Поиск по ключу заявки работает: повторная отправка не создаст дубль.'
        : 'Внимание: лид не находится по ключу заявки. При обрыве связи возможен дубль — сообщите разработчику.',
    ]
    try {
      await client.addOpenedTodo({
        leadId: externalId,
        number: lead.orderNumber,
        course: 'Проверочный курс',
        launch: '1–5 марта, онлайн в Zoom',
        name: lead.contact.name,
        phone: lead.contact.phone,
        email: '',
        mailed: false,
        now: new Date(),
      })
      details.push('Дело «Открылась запись на курс — позвонить клиенту» поставлено в этом лиде.')
    } catch (error) {
      details.push(
        `Дело в лиде поставить не удалось: ${error instanceof Error ? error.message : 'ошибка'}. Сообщите разработчику.`,
      )
    }
    return {
      ok: true,
      message: 'Тестовый лид отправлен.',
      link: client.leadUrl(externalId),
      details,
    }
  } catch (error) {
    return failure(error)
  }
}

/** «Поля лида портала»: свои поля и источники — коды нужны, чтобы заполнять лиды как привыкли менеджеры. */
export async function readLeadFields(): Promise<Bitrix24Reply> {
  const client = bitrix24Client()
  if (!client) return NOT_CONNECTED
  try {
    const { fields, sources } = await client.leadFields()
    return {
      ok: true,
      message: `Своих и обязательных полей лида: ${fields.length}, источников: ${sources.length}. Скопируйте этот текст разработчику.`,
      details: ['Поля:', ...fields, 'Источники:', ...sources],
    }
  } catch (error) {
    return failure(error)
  }
}

/** «Стадии сделок»: коды стадий воронки и какие выбраны для брони и полной оплаты. */
export async function readDealStages(): Promise<Bitrix24Reply> {
  const client = bitrix24Client()
  if (!client) return NOT_CONNECTED
  try {
    return {
      ok: true,
      message: 'Стадии сделок, куда приходят заказы с сайта.',
      details: await client.dealStages(),
    }
  } catch (error) {
    return failure(error)
  }
}

/** «Дослать отложенные»: заявки с ошибкой и подошедшим временем повтора. */
export async function retryDue(payload: Payload): Promise<Bitrix24Reply> {
  if (!bitrix24Client()) return NOT_CONNECTED
  try {
    const processed = await deliverDue(payload, crmGateway(), 20)
    return {
      ok: true,
      message: processed
        ? `Обработано заявок: ${processed}. Обновите страницу, чтобы увидеть состояние.`
        : 'Нечего досылать: отложенных заявок с подошедшим временем нет.',
    }
  } catch (error) {
    return failure(error)
  }
}

/** «Проверить открытие записи»: подписки резерва, у курса которых открылась запись. */
export async function runOpenings(payload: Payload): Promise<Bitrix24Reply> {
  const report = await checkOpenings(payload)
  const notes = [
    mailConfigured() ? '' : 'Почта сайта не настроена: письма подписчикам не уходят.',
    bitrix24Client() ? '' : 'Битрикс24 не подключён: дела менеджерам не ставятся.',
  ].filter(Boolean)
  return { ok: true, message: openingText(report), details: notes.length ? notes : undefined }
}

/**
 * «Отправить тестовое письмо»: письмо с почты сайта на ящик администратора, который нажал
 * кнопку. Проверка после ввода пароля приложения в Vercel — дошло ли и не попало ли в спам.
 */
export async function sendTestMail(to: string): Promise<Bitrix24Reply> {
  const summary = mailSummary()
  if (!summary)
    return {
      ok: false,
      status: 409,
      error:
        'Почта сайта не настроена: на Vercel нет SMTP_HOST, SMTP_USER или SMTP_PASSWORD. После ввода — Redeploy.',
    }
  const sent = await sendMail({
    to: [to],
    subject: 'Проверка почты сайта l-p.kz',
    text: [
      'Это тестовое письмо с сайта учебного центра «Лайн-Практик».',
      '',
      'Если вы его читаете — почта сайта работает: письма покупателям о заказе, счета организациям',
      'и письма резерва «открылась запись» будут уходить.',
      '',
      `Отправитель: ${summary.from}, сервер ${summary.host}:${summary.port}.`,
    ].join('\n'),
  })
  if (!sent.ok) return { ok: false, status: 502, error: sent.error }
  return {
    ok: true,
    message: `Письмо отправлено на ${to}. Проверьте ящик и папку «Спам».`,
  }
}
