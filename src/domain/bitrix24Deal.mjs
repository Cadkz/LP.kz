// Заказ сайта → сделка Битрикс24 (этап 4, с 07.12 — из корзины): контакт покупателя, компания
// (у организации), сделка со строкой на каждый курс и комментарием для менеджера. Только собирает запросы, сеть —
// в bitrix24Client.mjs. Ключ заказа пишется в ORIGIN_ID сделки, контакта и компании: повтор
// после обрыва связи находит созданное, а не создаёт второе.

import { ORIGINATOR, TEST_MARK } from './bitrix24.mjs'

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number | string} value */
const kzt = (value) => `${money.format(Number(value))} ₸`

const TITLE_LIMIT = 200
const NAME_LIMIT = 255

/** @typedef {import('./integrations').CrmDeal} CrmDeal */
/** @typedef {import('./integrations').CrmDealLine} CrmDealLine */

/**
 * Строки заказа. Снимки до 07.12 (один курс: course, launch с ценой, seats, listeners) лежат в
 * очереди в прежнем виде — из них получается одна строка «после подтверждения», полная оплата.
 * @param {CrmDeal} deal
 * @returns {CrmDealLine[]}
 */
export function dealLines(deal) {
  if (Array.isArray(deal.lines)) return deal.lines
  const old =
    /** @type {{ course: string, launch: { code: string | null, period: string, format: string, price: number }, seats: number, listeners: CrmDealLine['listeners'] }} */ (
      /** @type {unknown} */ (deal)
    )
  const due = old.launch.price * old.seats
  return [
    {
      course: old.course,
      path: 'confirm',
      launch: { code: old.launch.code, period: old.launch.period, format: old.launch.format },
      seats: old.seats,
      price: old.launch.price,
      mode: 'full',
      due,
      rest: 0,
      installment: null,
      listeners: old.listeners ?? [],
    },
  ]
}

/** @param {number} n */
const courses = (n) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'курс'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? 'курса'
      : 'курсов'

/**
 * «Заказ с сайта l-p.kz: Revit. Базовый (LP-20261204-K7M2P)», у нескольких курсов —
 * «… Revit. Базовый и ещё 2 курса (…)».
 * @param {CrmDeal} deal
 */
export function dealTitle(deal) {
  const lines = dealLines(deal)
  const more = lines.length > 1 ? ` и ещё ${lines.length - 1} ${courses(lines.length - 1)}` : ''
  const tail = `${more} (${deal.orderNumber})`
  const what = `Заказ с сайта l-p.kz: ${lines[0]?.course ?? ''}`
  const room = TITLE_LIMIT - tail.length
  return `${what.length > room ? `${what.slice(0, room - 1)}…` : what}${tail}`
}

/** Путь строки словами — для менеджера. */
const PATH_TEXT = {
  pay: 'оплата сразу',
  confirm: 'подтвердить места, потом оплата',
  reserve: 'резерв, без оплаты',
  request: 'заявка, дата не назначена',
}

/**
 * Курс в комментарии: путь, запуск, места и деньги, рассрочка, слушатели.
 * @param {CrmDealLine} line
 * @param {number} index
 * @param {number} count
 */
function lineBlock(line, index, count) {
  const head = count > 1 ? `${index + 1}. ` : ''
  const rows = [`${head}Курс: ${line.course} — ${PATH_TEXT[line.path]}`]
  if (line.launch) {
    const where = [
      line.launch.period,
      line.launch.format,
      line.launch.code && `код ${line.launch.code}`,
    ]
    rows.push(`Запуск: ${where.filter(Boolean).join(', ')}`)
  }
  const paid = line.path === 'pay' || line.path === 'confirm'
  if (paid && line.price) {
    rows.push(`Мест: ${line.seats} × ${kzt(line.price)} = ${kzt(line.price * line.seats)}`)
    if (line.mode === 'booking')
      rows.push(`Бронь: ${kzt(line.due)} сейчас, остаток ${kzt(line.rest)} — до старта`)
  } else if (line.price) rows.push(`Человек: ${line.seats}, цена ${kzt(line.price)} за слушателя`)
  else rows.push(`Человек: ${line.seats}`)
  if (line.installment)
    rows.push(
      `Рассрочка Kaspi${line.mode === 'booking' ? ' на остаток' : ''}: ${line.installment.months} мес. по ${kzt(line.installment.monthly)}, всего ${kzt(line.installment.total)}`,
    )
  if (line.bonus)
    rows.push(`Бонусы клиенту после полной оплаты: ${kzt(line.bonus)} (без рассрочки)`)
  if (line.listeners.length)
    rows.push(
      'Слушатели (для сертификатов):',
      ...line.listeners.map((item, n) => `${n + 1}. ${item.name}, ${item.phone}, ${item.email}`),
    )
  // Организация в корзине называет только число мест (25.12.2026).
  else if (paid) rows.push('Слушатели: организация впишет после оплаты')
  return rows
}

/** @param {CrmDeal} deal */
function paymentLine(deal) {
  const { payment } = deal
  if (payment.method === 'kaspi-credit' && payment.months && payment.monthly)
    return `Оплата: ${payment.label}, ${payment.months} мес. по ${kzt(payment.monthly)}`
  return `Оплата: ${payment.label}`
}

/** @param {CrmDeal} deal */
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

/**
 * Что сделать менеджеру — последним блоком, по путям строк и способу оплаты.
 * @param {CrmDeal} deal
 * @param {CrmDealLine[]} lines
 */
function nextSteps(deal, lines) {
  const names = (/** @type {CrmDealLine['path']} */ path) =>
    lines
      .filter((line) => line.path === path)
      .map((line) => `«${line.course}»`)
      .join(', ')
  const steps = []
  const pay = names('pay')
  const confirm = names('confirm')
  const method = deal.payment.method
  if (pay) {
    if (method === 'card')
      steps.push(
        deal.cardOnline
          ? `Оплата картой на сайте: ${pay}. Статус оплаты придёт от банка.`
          : `Клиент хочет оплатить картой: ${pay}. Онлайн-оплата на сайте ещё не подключена — отправьте ссылку на оплату и закрепите места.`,
      )
    else if (method === 'invoice')
      steps.push(
        deal.invoiceUrl
          ? `Клиенту выдан счёт на ${pay}. Проверьте счёт, закрепите места после оплаты.`
          : `Выставьте счёт на ${pay} — реквизиты для счёта на сайте не подтверждены.`,
      )
    else if (method === 'kaspi')
      steps.push(
        `Выставьте счёт в Kaspi.kz на номер клиента: ${pay}. Закрепите места после оплаты.`,
      )
    else if (method === 'kaspi-credit')
      steps.push(`Выставьте в Kaspi.kz счёт на рассрочку на номер клиента: ${pay}.`)
  }
  if (confirm)
    steps.push(
      `Проверьте места и подтвердите клиенту: ${confirm}. Затем отправьте ${method === 'invoice' ? 'счёт' : method === 'card' ? 'ссылку на оплату картой' : 'счёт в Kaspi.kz'}.`,
    )
  const reserve = names('reserve')
  if (reserve)
    steps.push(
      `Резерв: ${reserve}. Когда откроется запись, сайт отправит клиенту письмо и поставит вам дело.`,
    )
  const request = names('request')
  if (request)
    steps.push(`Заявка без даты: ${request}. Подберите группу и даты, позвоните клиенту.`)
  return steps
}

/**
 * Комментарий сделки: итог, курсы с путями и слушателями, покупатель, слова клиента, что делать.
 * @param {CrmDeal} deal
 */
export function dealComment(deal) {
  const lines = dealLines(deal)
  const totals = deal.totals
  const summary = [paymentLine(deal)]
  if (totals) {
    const parts = [
      totals.payNow && `сразу ${kzt(totals.payNow)}`,
      totals.afterConfirm && `после подтверждения ${kzt(totals.afterConfirm)}`,
      totals.rest && `остаток по броням до старта ${kzt(totals.rest)}`,
    ].filter(Boolean)
    if (parts.length) summary.push(`К оплате: ${parts.join('; ')}. Всего: ${kzt(deal.totalKzt)}`)
    if (totals.bonus)
      summary.push(
        `Начислить бонусы после полной оплаты: ${kzt(totals.bonus)} (1 бонус = 1 ₸, 12 месяцев, можно оплатить курс целиком)`,
      )
  }
  if (deal.promo)
    summary.push(
      `Промокод ${deal.promo.code}: скидка ${kzt(deal.promo.discount)} уже в цене курсов`,
    )
  /** @type {string[][]} */
  const blocks = [summary, ...lines.map((line, index) => lineBlock(line, index, lines.length))]
  blocks.push(buyerLines(deal))
  if (deal.invoiceUrl) blocks.push([`Счёт на оплату: ${deal.invoiceUrl}`])
  if (deal.comment) blocks.push(['Комментарий клиента:', deal.comment])
  const from = deal.source.page ? `Откуда: страница ${deal.source.page}` : ''
  blocks.push([from, ...nextSteps(deal, lines)].filter(Boolean))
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
 * Строки сделки — по курсу на строку: название с кодом и датами, цена за слушателя, места.
 * У резерва и заявки цена 0 (за них не платят), путь — в названии.
 * @param {CrmDeal} deal
 */
export function toBitrix24DealRows(deal) {
  return dealLines(deal).map((line) => {
    const extra = [line.launch?.code, line.launch?.period].filter(Boolean).join(', ')
    const paid = line.path === 'pay' || line.path === 'confirm'
    const tail = paid ? '' : ` — ${PATH_TEXT[line.path]}`
    const name = `${line.course}${extra ? ` (${extra})` : ''}${tail}`
    return {
      PRODUCT_ID: 0,
      PRODUCT_NAME: name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT - 1)}…` : name,
      PRICE: String(paid ? (line.price ?? 0) : 0),
      QUANTITY: line.seats,
      MEASURE_CODE: 796,
      MEASURE_NAME: 'шт',
    }
  })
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
