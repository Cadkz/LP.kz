// Передача заявок в Битрикс24 через входящий вебхук (перенесено из cad.kz). Сеть подаётся снаружи (fetch), чтобы логику
// можно было проверить без портала. Адрес вебхука — секрет: в ошибки и журнал он не попадает.

import {
  DIALOG_MARK,
  describeLeadFields,
  describeSources,
  dialogText,
  findLeadQuery,
  OPENED_MARK,
  OWNER_TYPE,
  pickFoundLead,
  toBitrix24Lead,
  toBitrix24Rows,
  toBitrix24Todo,
} from './bitrix24.mjs'
import {
  findByKeyQuery,
  pickDuplicateContact,
  toBitrix24Company,
  toBitrix24Contact,
  toBitrix24Deal,
  toBitrix24DealRows,
} from './bitrix24Deal.mjs'
import {
  needsTodo,
  paymentComment,
  paymentMark,
  toBitrix24PaymentTodo,
} from './bitrix24Payment.mjs'
import {
  describeStages,
  movesForward,
  readStages,
  stageAfterPayment,
  stageDirectory,
} from './bitrix24Stage.mjs'
import { AmbiguousDeliveryError } from './outbox.mjs'

const TIMEOUT_MS = 10_000

/** Ошибка, которую вернул сам Битрикс24: запрос дошёл и точно не выполнен. */
export class Bitrix24Error extends Error {
  constructor(method, code, description) {
    super(`Битрикс24, ${method}: ${code}${description ? ` — ${description}` : ''}`)
    this.code = code
  }
}

/**
 * Проверяет адрес вебхука: https, путь /rest/<пользователь>/<ключ>/. Возвращает базовый адрес
 * со слешем на конце и домен портала (домен не секрет, его можно показывать).
 * @param {string | undefined} value
 */
export function parseWebhookUrl(value) {
  const text = (value ?? '').trim()
  if (!text) return null
  let url
  try {
    url = new URL(text)
  } catch {
    return null
  }
  const match = url.pathname.match(/^\/rest\/(\d+)\/([A-Za-z0-9]+)\/?/)
  if (url.protocol !== 'https:' || !match) return null
  return { base: `${url.origin}/rest/${match[1]}/${match[2]}/`, host: url.host, userId: match[1] }
}

/** Короткое описание ошибки без адреса вебхука. */
function cleanDescription(text) {
  return String(text ?? '')
    .replace(/https?:\/\/\S+/g, '[адрес]')
    .slice(0, 200)
}

/**
 * @param {{
 *   webhookUrl: string,
 *   fetch: typeof globalThis.fetch,
 *   test?: boolean,
 *   responsibleId?: string,
 *   dealCategoryId?: string,
 *   paidStageId?: string,
 *   fullStageId?: string,
 *   timeoutMs?: number,
 * }} options
 */
export function createBitrix24Client(options) {
  const parsed = parseWebhookUrl(options.webhookUrl)
  if (!parsed)
    throw new Error('Адрес вебхука Битрикс24 не похож на https://<портал>/rest/<id>/<ключ>/')
  const timeoutMs = options.timeoutMs ?? TIMEOUT_MS
  const stageCodes = { paid: options.paidStageId, full: options.fullStageId }

  /**
   * Один вызов метода. Сбой связи (таймаут, обрыв) — неясный итог: запрос мог выполниться.
   * @param {string} method
   * @param {object} params
   */
  async function call(method, params = {}) {
    let response
    try {
      response = await options.fetch(`${parsed.base}${method}.json`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      const reason =
        error instanceof Error && error.name === 'TimeoutError' ? 'нет ответа' : 'обрыв связи'
      throw new AmbiguousDeliveryError(`Битрикс24, ${method}: ${reason}`)
    }
    let body
    try {
      body = await response.json()
    } catch {
      if (response.status >= 500)
        throw new AmbiguousDeliveryError(`Битрикс24, ${method}: ответ ${response.status}`)
      throw new Bitrix24Error(method, `HTTP_${response.status}`, 'ответ не в формате JSON')
    }
    if (body && typeof body === 'object' && 'error' in body)
      throw new Bitrix24Error(method, String(body.error), cleanDescription(body.error_description))
    if (!response.ok) throw new Bitrix24Error(method, `HTTP_${response.status}`, '')
    return body?.result
  }

  /**
   * Лид (или сделка, контакт, компания) с этим ключом уже есть? Возвращает его ID.
   * @param {string} idempotencyKey
   * @param {'lead' | 'deal' | 'contact' | 'company'} [entity]
   */
  async function find(idempotencyKey, entity = 'lead') {
    const query = entity === 'lead' ? findLeadQuery(idempotencyKey) : findByKeyQuery(idempotencyKey)
    const result = await call(`crm.${entity}.list`, query)
    const id = pickFoundLead(result, idempotencyKey)
    return id ? { externalId: id } : null
  }

  /** Создаёт запись и возвращает её ID. */
  async function create({ method, params }) {
    const created = await call(method, params)
    if (!created) throw new Bitrix24Error(method, 'NO_ID', 'Битрикс24 не вернул номер записи')
    return String(created)
  }

  /**
   * Контакт покупателя: созданный прошлой попыткой (по ключу), иначе уже известный порталу
   * по телефону, иначе новый.
   * @param {import('./integrations').CrmDeal} deal
   */
  async function dealContact(deal) {
    const own = await find(deal.idempotencyKey, 'contact')
    if (own) return own.externalId
    const same = await call('crm.duplicate.findbycomm', {
      entity_type: 'CONTACT',
      type: 'PHONE',
      values: [deal.buyer.phone],
    })
    return pickDuplicateContact(same) ?? create(toBitrix24Contact(deal, options))
  }

  /**
   * Сделка заказа: контакт, компания (у организации), сделка, строка курса. Каждый шаг сначала
   * ищет созданное прошлой попыткой по ключу заказа — повтор после обрыва не плодит дубли.
   * @param {import('./integrations').CrmDeal} deal
   */
  async function deliverDeal(deal) {
    const existing = await find(deal.idempotencyKey, 'deal')
    let id = existing?.externalId
    if (!id) {
      const contactId = await dealContact(deal)
      let companyId
      if (deal.buyer.type === 'company')
        companyId =
          (await find(deal.idempotencyKey, 'company'))?.externalId ??
          (await create(toBitrix24Company(deal, options)))
      id = await create(
        toBitrix24Deal(
          deal,
          { contactId, companyId },
          {
            test: options.test,
            responsibleId: options.responsibleId,
            categoryId: options.dealCategoryId,
          },
        ),
      )
    }
    await call('crm.deal.productrows.set', { id, rows: toBitrix24DealRows(deal) })
    return { status: /** @type {const} */ ('sent'), externalId: id }
  }

  /** @param {string | number | null | undefined} categoryId */
  const loadStages = async (categoryId) =>
    readStages(
      await call('crm.status.list', {
        filter: { ENTITY_ID: stageDirectory(categoryId) },
        order: { SORT: 'ASC' },
      }),
    )

  /**
   * Сделка — на стадию `target`, только вперёд: дальше неё или закрытую не трогаем.
   * @param {string} id
   * @param {string | null} target
   */
  async function moveDeal(id, target) {
    if (!target) return
    const deal = await call('crm.deal.get', { id })
    if (!movesForward(await loadStages(deal?.CATEGORY_ID), String(deal?.STAGE_ID ?? ''), target))
      return
    await call('crm.deal.update', { id: Number(id), fields: { STAGE_ID: target } })
  }

  /** Стадии воронки, куда приходят заказы с сайта, — коды для настроек. */
  async function dealStages() {
    return describeStages(await loadStages(options.dealCategoryId), stageCodes)
  }

  /**
   * Оплата по заказу (картой или отметка менеджера): запись в ленте сделки, дело менеджеру, стадия (если
   * её код задан). Сделку ищем по ключу заказа; её ещё нет (заказ в очереди) — ошибка, очередь
   * повторит. Перед записью и делом смотрим, нет ли их уже (повтор после обрыва не задвоит).
   * @param {import('./integrations').CrmPayment} payment
   */
  async function deliverPayment(payment) {
    const deal = await find(payment.dealKey, 'deal')
    if (!deal)
      throw new Bitrix24Error('crm.deal.list', 'NO_DEAL', 'сделки заказа ещё нет в Битрикс24')
    const id = deal.externalId
    const mark = paymentMark(payment)
    const comments = await call('crm.timeline.comment.list', {
      filter: { ENTITY_ID: id, ENTITY_TYPE: 'deal' },
      select: ['ID', 'COMMENT'],
    })
    const written =
      Array.isArray(comments) && comments.some((row) => String(row?.COMMENT ?? '').includes(mark))
    if (!written)
      await call('crm.timeline.comment.add', {
        fields: { ENTITY_ID: id, ENTITY_TYPE: 'deal', COMMENT: paymentComment(payment) },
      })
    const activities = needsTodo(payment)
      ? await call('crm.activity.list', {
          filter: { OWNER_TYPE_ID: OWNER_TYPE.deal, OWNER_ID: Number(id) },
          select: ['ID', 'SUBJECT'],
        })
      : []
    const hasTodo =
      !needsTodo(payment) ||
      (Array.isArray(activities) &&
        activities.some((row) => String(row?.SUBJECT ?? '').includes(`(${payment.invoiceId})`)))
    if (!hasTodo) {
      const todo = toBitrix24PaymentTodo(payment, {
        dealId: id,
        now: new Date(),
        responsibleId: options.responsibleId,
      })
      await call(todo.method, todo.params)
    }
    await moveDeal(id, stageAfterPayment(payment, stageCodes))
    return { status: /** @type {const} */ ('sent'), externalId: id }
  }

  /**
   * Заявка — лид, заказ — сделка. У лида сначала ищем лид по ключу: если прошлая попытка создала
   * его, но ответ не дошёл, второй не создаётся. Строки задаются целиком, повтор их не удваивает.
   */
  async function deliver(item) {
    if (item.entity === 'deal') return deliverDeal(item)
    if (item.entity === 'payment') return deliverPayment(item)
    const lead = item
    const existing = await find(lead.idempotencyKey)
    let id = existing?.externalId
    const repeat = Boolean(id)
    if (!id) {
      const { method, params } = toBitrix24Lead(lead, {
        test: options.test,
        responsibleId: options.responsibleId,
      })
      const created = await call(method, params)
      if (!created) throw new Bitrix24Error(method, 'NO_ID', 'Битрикс24 не вернул номер лида')
      id = String(created)
    }
    const rows = toBitrix24Rows(lead)
    if (rows.length) await call('crm.lead.productrows.set', { id, rows })
    await addDialog(id, lead, repeat)
    return { status: /** @type {const} */ ('sent'), externalId: id }
  }

  /**
   * Переписка с Лайни — записью в ленте лида (как у Кадди на cad.kz). При повторе (лид уже был)
   * сначала смотрим, нет ли уже такой записи, чтобы переписка не задвоилась.
   * @param {string} id
   * @param {import('./integrations').CrmLead} lead
   * @param {boolean} repeat
   */
  async function addDialog(id, lead, repeat) {
    const text = dialogText(lead)
    if (!text) return
    if (repeat) {
      const list = await call('crm.timeline.comment.list', {
        filter: { ENTITY_ID: id, ENTITY_TYPE: 'lead' },
        select: ['ID', 'COMMENT'],
      })
      if (
        Array.isArray(list) &&
        list.some((row) => String(row?.COMMENT ?? '').includes(DIALOG_MARK))
      )
        return
    }
    await call('crm.timeline.comment.add', {
      fields: { ENTITY_ID: id, ENTITY_TYPE: 'lead', COMMENT: text },
    })
  }

  /**
   * Дело менеджеру в лиде резерва или в сделке заказа: открылась запись. Перед созданием смотрим
   * дела лида (сделки) — если прошлая попытка его создала, но ответ не дошёл, второе не ставим.
   * @param {Parameters<typeof toBitrix24Todo>[0]} input
   */
  async function addOpenedTodo(input) {
    const list = await call('crm.activity.list', {
      filter: {
        OWNER_TYPE_ID: OWNER_TYPE[input.ownerType ?? 'lead'],
        OWNER_ID: Number(input.leadId),
      },
      select: ['ID', 'SUBJECT'],
    })
    const found = Array.isArray(list)
      ? list.find((row) => String(row?.SUBJECT ?? '').startsWith(OPENED_MARK))
      : null
    if (found?.ID) return String(found.ID)
    const { method, params } = toBitrix24Todo({ ...input, responsibleId: options.responsibleId })
    const created = await call(method, params)
    const id = created && typeof created === 'object' ? created.id : created
    if (!id) throw new Bitrix24Error(method, 'NO_ID', 'Битрикс24 не вернул номер дела')
    return String(id)
  }

  /** Ссылка на лид в портале для админки. */
  function leadUrl(id) {
    return `https://${parsed.host}/crm/lead/details/${id}/`
  }

  /** Ссылка на сделку в портале для админки. */
  function dealUrl(id) {
    return `https://${parsed.host}/crm/deal/details/${id}/`
  }

  /** Что умеет вебхук: права и от чьего имени работает. Для страницы проверки в админке. */
  async function check() {
    const scopes = await call('scope')
    const profile = await call('profile')
    const name = [profile?.NAME, profile?.LAST_NAME].filter(Boolean).join(' ')
    return {
      host: parsed.host,
      scopes: Array.isArray(scopes) ? scopes.map(String) : [],
      user: name || `ID ${parsed.userId}`,
      admin: Boolean(profile?.ADMIN),
    }
  }

  /** Свои поля лида и источники портала — чтобы сопоставить их с заявками сайта. */
  async function leadFields() {
    const fields = await call('crm.lead.fields')
    const sources = await call('crm.status.list', { filter: { ENTITY_ID: 'SOURCE' } })
    return { fields: describeLeadFields(fields), sources: describeSources(sources) }
  }

  return {
    call,
    find,
    deliver,
    addOpenedTodo,
    leadUrl,
    dealUrl,
    check,
    leadFields,
    dealStages,
    host: parsed.host,
  }
}
