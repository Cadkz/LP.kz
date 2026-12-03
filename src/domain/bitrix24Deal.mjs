// Заказ сайта → сделка Битрикс24 (этап 4): контакт покупателя, компания (у организации),
// сделка со строкой курса и комментарием для менеджера. Только собирает запросы, сеть —
// в bitrix24Client.mjs. Ключ заказа пишется в ORIGIN_ID сделки, контакта и компании: повтор
// после обрыва связи находит созданное, а не создаёт второе.

import { ORIGINATOR, TEST_MARK } from './bitrix24.mjs'

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number | string} value */
const kzt = (value) => `${money.format(Number(value))} ₸`

const TITLE_LIMIT = 200
const NAME_LIMIT = 255

/**
 * «Заказ с сайта l-p.kz: Revit. Базовый (LP-20261204-K7M2P)».
 * @param {import('./integrations').CrmDeal} deal
 */
export function dealTitle(deal) {
  const what = `Заказ с сайта l-p.kz: ${deal.course}`
  const tail = ` (${deal.orderNumber})`
  const room = TITLE_LIMIT - tail.length
  return `${what.length > room ? `${what.slice(0, room - 1)}…` : what}${tail}`
}

/** @param {import('./integrations').CrmDeal} deal */
function paymentLine(deal) {
  const { payment } = deal
  if (payment.method === 'kaspi-credit' && payment.months && payment.monthly)
    return `Оплата: ${payment.label}, ${payment.months} мес. по ${kzt(payment.monthly)}`
  return `Оплата: ${payment.label}`
}

/** @param {import('./integrations').CrmDeal} deal */
function buyerLines(deal) {
  const { buyer } = deal
  const contacts = [buyer.phone, buyer.email].filter(Boolean).join(', ')
  if (buyer.type === 'person') return [`Покупатель: физлицо, ${buyer.name}, ${contacts}`]
  return [
    `Покупатель: ${buyer.company}, БИН ${buyer.bin}`,
    `Юридический адрес: ${buyer.address}`,
    `Контактное лицо: ${buyer.name}, ${contacts}`,
  ]
}

/** Что ждёт клиент — последняя строка, чтобы менеджер сразу понял следующий шаг. */
const NEXT_STEP = {
  invoice:
    'Клиенту выдан счёт на оплату. Проверьте счёт, при необходимости отправьте договор, подтвердите места после оплаты.',
  kaspi: 'Клиент хочет оплатить через Kaspi.kz: выставьте счёт в Kaspi Pay и подтвердите места.',
  'kaspi-credit':
    'Клиент хочет рассрочку Kaspi: выставьте счёт на рассрочку в Kaspi Pay и подтвердите места.',
  card: 'Клиент хочет оплатить картой. Онлайн-оплата на сайте ещё не подключена — отправьте ссылку на оплату и подтвердите места.',
}

/**
 * Комментарий сделки: курс и запуск, покупатель, способ оплаты, слушатели, слова клиента.
 * @param {import('./integrations').CrmDeal} deal
 */
export function dealComment(deal) {
  const { launch } = deal
  const where = [launch.period, launch.format, launch.code && `код ${launch.code}`]
  const blocks = [
    [
      `Курс: ${deal.course}`,
      `Запуск: ${where.filter(Boolean).join(', ')}`,
      `Мест: ${deal.seats} × ${kzt(launch.price)} = ${kzt(deal.totalKzt)}`,
      paymentLine(deal),
    ],
    buyerLines(deal),
    [
      'Слушатели (для сертификатов):',
      ...deal.listeners.map(
        (item, index) => `${index + 1}. ${item.name}, ${item.phone}, ${item.email}`,
      ),
    ],
  ]
  if (deal.invoiceUrl) blocks.push([`Счёт на оплату: ${deal.invoiceUrl}`])
  if (deal.comment) blocks.push(['Комментарий клиента:', deal.comment])
  const from = deal.source.page ? `Откуда: страница ${deal.source.page}` : ''
  blocks.push([from, NEXT_STEP[deal.payment.method]].filter(Boolean))
  return blocks.map((block) => block.join('\n')).join('\n\n')
}

/**
 * @typedef {{ test?: boolean, responsibleId?: string, categoryId?: string }} DealOptions
 *   test — тестовая копия сайта (пометка в названии); responsibleId — ID пользователя Битрикс24;
 *   categoryId — воронка сделок (пусто — общая).
 */

/** @param {string | undefined} id */
const assigned = (id) => (id ? { ASSIGNED_BY_ID: id } : {})

/**
 * Контакт покупателя (или контактного лица организации). ФИО целиком в имени: порядок слов
 * у людей разный, менеджер поправит сам.
 * @param {import('./integrations').CrmDeal} deal
 * @param {DealOptions} [options]
 */
export function toBitrix24Contact(deal, options = {}) {
  return {
    method: 'crm.contact.add',
    params: {
      fields: {
        NAME: deal.buyer.name,
        PHONE: [{ VALUE: deal.buyer.phone, VALUE_TYPE: 'WORK' }],
        EMAIL: [{ VALUE: deal.buyer.email, VALUE_TYPE: 'WORK' }],
        SOURCE_ID: 'WEB',
        SOURCE_DESCRIPTION: `Заказ ${deal.orderNumber} с сайта l-p.kz`,
        ORIGINATOR_ID: ORIGINATOR,
        ORIGIN_ID: deal.idempotencyKey,
        ...assigned(options.responsibleId),
      },
      params: { REGISTER_SONET_EVENT: 'N' },
    },
  }
}

/**
 * Компания-покупатель. БИН и адрес — в комментарии: реквизиты портала настраиваются по-разному
 * (шаблоны), это решат с менеджерами.
 * @param {import('./integrations').CrmDeal} deal
 * @param {DealOptions} [options]
 */
export function toBitrix24Company(deal, options = {}) {
  const { buyer } = deal
  return {
    method: 'crm.company.add',
    params: {
      fields: {
        TITLE: buyer.company,
        PHONE: [{ VALUE: buyer.phone, VALUE_TYPE: 'WORK' }],
        EMAIL: [{ VALUE: buyer.email, VALUE_TYPE: 'WORK' }],
        COMMENTS: `БИН ${buyer.bin}\nЮридический адрес: ${buyer.address}`,
        ORIGINATOR_ID: ORIGINATOR,
        ORIGIN_ID: deal.idempotencyKey,
        ...assigned(options.responsibleId),
      },
      params: { REGISTER_SONET_EVENT: 'N' },
    },
  }
}

/**
 * Сделка с контактом и компанией.
 * @param {import('./integrations').CrmDeal} deal
 * @param {{ contactId?: string, companyId?: string }} links
 * @param {DealOptions} [options]
 */
export function toBitrix24Deal(deal, links, options = {}) {
  const title = dealTitle(deal)
  return {
    method: 'crm.deal.add',
    params: {
      fields: {
        TITLE: options.test ? `${TEST_MARK} · ${title}` : title,
        OPPORTUNITY: deal.totalKzt,
        CURRENCY_ID: 'KZT',
        COMMENTS: dealComment(deal),
        SOURCE_ID: 'WEB',
        SOURCE_DESCRIPTION: `Оформление заказа на сайте${deal.source.page ? `; страница ${deal.source.page}` : ''}`,
        ORIGINATOR_ID: ORIGINATOR,
        ORIGIN_ID: deal.idempotencyKey,
        ...(links.contactId ? { CONTACT_ID: links.contactId } : {}),
        ...(links.companyId ? { COMPANY_ID: links.companyId } : {}),
        ...(options.categoryId ? { CATEGORY_ID: options.categoryId } : {}),
        ...assigned(options.responsibleId),
      },
      params: { REGISTER_SONET_EVENT: 'N' },
    },
  }
}

/**
 * Строка курса в сделке: название с кодом и датами запуска, цена за слушателя, места.
 * @param {import('./integrations').CrmDeal} deal
 */
export function toBitrix24DealRows(deal) {
  const extra = [deal.launch.code, deal.launch.period].filter(Boolean).join(', ')
  const name = extra ? `${deal.course} (${extra})` : deal.course
  return [
    {
      PRODUCT_ID: 0,
      PRODUCT_NAME: name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT - 1)}…` : name,
      PRICE: String(deal.launch.price),
      QUANTITY: deal.seats,
      MEASURE_CODE: 796,
      MEASURE_NAME: 'шт',
    },
  ]
}

/**
 * Поиск по ключу заказа (crm.deal.list, crm.contact.list, crm.company.list).
 * @param {string} idempotencyKey
 */
export function findByKeyQuery(idempotencyKey) {
  return {
    filter: { ORIGINATOR_ID: ORIGINATOR, ORIGIN_ID: idempotencyKey },
    select: ['ID', 'ORIGINATOR_ID', 'ORIGIN_ID'],
    order: { ID: 'DESC' },
  }
}

/**
 * Контакт с тем же телефоном из ответа crm.duplicate.findbycomm: { CONTACT: [12, 15] } → '12'.
 * Повторный покупатель не плодит контакты-дубли.
 * @param {unknown} result
 */
export function pickDuplicateContact(result) {
  if (!result || typeof result !== 'object' || Array.isArray(result)) return null
  const ids = /** @type {{ CONTACT?: unknown }} */ (result).CONTACT
  return Array.isArray(ids) && ids.length ? String(ids[0]) : null
}
