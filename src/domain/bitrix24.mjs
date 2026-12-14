// Сопоставление заявки сайта с лидом Битрикс24 (как на cad.kz, упрощено под учебный центр):
// поля лида (crm.lead.add), строка курса (crm.lead.productrows.set), поиск по ключу и дело
// менеджеру, когда открылась запись (crm.activity.todo.add). Только собирает запросы, сеть —
// в bitrix24Client.mjs.

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })

/** @param {number | string} value */
function kzt(value) {
  return `${money.format(Number(value))} ₸`
}

/** Метка заявок с тестовой копии: менеджер сразу видит, что это проверка, а не клиент. */
export const TEST_MARK = 'ТЕСТ сайта'

/** Откуда пришёл лид: по этой паре при неясном ответе ищем уже созданный лид, а не создаём второй. */
export const ORIGINATOR = 'l-p.kz'

const TITLE_LIMIT = 200

/**
 * Название лида — видно в списке без открытия карточки: что за заявка и какой курс, номер заявки
 * в конце для поиска. «Резерв на курс с сайта l-p.kz: Revit. Базовый (LP-20261203-K7M2P)».
 * @param {import('./integrations').CrmLead} lead
 */
export function leadTitle(lead) {
  // Из чата с Лайни курса в заявке нет — что нужно, говорит собранное Лайни.
  const asked =
    lead.chat?.summary.find((d) => d.title === 'Курс')?.value ??
    lead.chat?.summary.find((d) => d.title === 'Что нужно')?.value
  const what = lead.chat
    ? `Чат с Лайни на сайте l-p.kz${asked ? `: ${asked}` : ''}`
    : lead.course
      ? `${lead.kindLabel} с сайта l-p.kz: ${lead.course}`
      : `${lead.kindLabel} с сайта l-p.kz`
  const tail = ` (${lead.orderNumber})`
  const room = TITLE_LIMIT - tail.length
  return `${what.length > room ? `${what.slice(0, room - 1)}…` : what}${tail}`
}

/** @param {import('./integrations').CrmLead} lead */
function launchLine(lead) {
  const launch = lead.launch
  if (!launch) return ''
  const parts = [launch.period, launch.format, launch.code && `код ${launch.code}`]
  const price = launch.price ? `, ${kzt(launch.price)} за слушателя` : ''
  return `Запуск: ${parts.filter(Boolean).join(', ')}${price}`
}

/** Что ждёт клиент — последняя строка комментария, чтобы менеджер сразу понял следующий шаг. */
const NEXT_STEP = {
  signup: 'Клиент хочет записаться: подтвердите место и выставьте оплату.',
  reserve:
    'Старт больше чем через 3 месяца — клиент в резерве. Когда откроется запись, сайт пришлёт ему письмо и поставит дело в этом лиде.',
  corporate: 'Нужна группа под компанию: согласуйте даты, формат и стоимость.',
  question: 'Клиент ждёт ответа на вопрос.',
  program:
    'Клиент скачал программу курса — интересуется, но ещё не записался. Позвоните: ответьте на вопросы и предложите ближайшую группу.',
  abandoned:
    'Клиент положил курсы в корзину и вписал телефон, но заказ не оформил. Через час сайт отправил ему письмо со ссылкой «продолжить оформление». Напишите в WhatsApp или позвоните.',
}

/**
 * Комментарий лида — короткая выжимка, чтобы менеджер за 10 секунд понял, что нужно.
 * @param {import('./integrations').CrmLead} lead
 */
export function leadComment(lead) {
  const blocks = []
  if (lead.chat?.summary.length)
    blocks.push([
      'Что нужно клиенту (собрала Лайни в чате):',
      ...lead.chat.summary.map((d) => `— ${d.title}: ${d.value}`),
    ])
  const about = [
    lead.course && `Курс: ${lead.course}`,
    launchLine(lead),
    lead.seats &&
      (lead.kind === 'corporate'
        ? `Человек в группе: ${lead.seats}`
        : `Мест: ${lead.seats}${BigInt(lead.totalKzt || '0') > 0n ? `, итого ${kzt(lead.totalKzt)}` : ''}`),
    lead.company && `Организация: ${lead.company}`,
  ].filter(Boolean)
  if (about.length) blocks.push(about)
  if (lead.details?.length) blocks.push(lead.details)
  if (lead.comment)
    blocks.push([
      lead.kind === 'question' && !lead.chat ? 'Вопрос клиента:' : 'Комментарий клиента:',
      lead.comment,
    ])
  const footer = []
  const where = [lead.source.button, lead.source.page && `страница ${lead.source.page}`]
    .filter(Boolean)
    .join(', ')
  if (where) footer.push(`Откуда: ${where}`)
  footer.push(
    lead.chat
      ? 'Клиент ждёт звонка. Переписка с Лайни — в ленте лида справа.'
      : lead.kind === 'reserve' && !lead.subscribed
        ? 'Клиент в резерве. Письмо об открытии записи не подписано — сообщите сами.'
        : NEXT_STEP[lead.kind],
  )
  blocks.push(footer)
  return blocks.map((block) => block.join('\n')).join('\n\n')
}

/** Метка записи с перепиской в ленте лида: по ней повтор понимает, что запись уже есть. */
export const DIALOG_MARK = 'Переписка с Лайни на сайте'

/**
 * Переписка для записи в ленте лида (crm.timeline.comment.add), с жирными «Клиент» и «Лайни»
 * (BB-коды ленты Битрикс24). Пусто, если переписки нет. Как у Кадди на cad.kz.
 * @param {import('./integrations').CrmLead} lead
 */
export function dialogText(lead) {
  const messages = lead.chat?.messages ?? []
  if (!messages.length) return ''
  const lines = messages.map((message) => {
    const who = message.role === 'user' ? 'Клиент' : 'Лайни (ИИ)'
    return `[b]${who}:[/b] ${message.content.replaceAll('[', '(').replaceAll(']', ')')}`
  })
  return [`[b]${DIALOG_MARK}[/b]`, '', ...lines].join('\n')
}

/**
 * @param {import('./integrations').CrmLead} lead
 * @param {{ test?: boolean, responsibleId?: string }} [options] test — пометить лид как проверку
 *   (тестовая копия сайта); responsibleId — ID пользователя Битрикс24, на которого ставить лид.
 */
export function toBitrix24Lead(lead, options = {}) {
  const title = leadTitle(lead)
  const total = BigInt(lead.totalKzt || '0')
  return {
    method: 'crm.lead.add',
    params: {
      fields: {
        TITLE: options.test ? `${TEST_MARK} · ${title}` : title,
        NAME: lead.contact.name,
        COMPANY_TITLE: lead.company || undefined,
        PHONE: [{ VALUE: lead.contact.phone, VALUE_TYPE: 'WORK' }],
        EMAIL: lead.contact.email ? [{ VALUE: lead.contact.email, VALUE_TYPE: 'WORK' }] : undefined,
        OPPORTUNITY: total > 0n ? lead.totalKzt : undefined,
        CURRENCY_ID: 'KZT',
        COMMENTS: leadComment(lead),
        SOURCE_ID: 'WEB',
        SOURCE_DESCRIPTION:
          [`Кнопка: ${lead.source.button}`, lead.source.page && `Страница: ${lead.source.page}`]
            .filter(Boolean)
            .join('; ') || undefined,
        ORIGINATOR_ID: ORIGINATOR,
        ORIGIN_ID: lead.idempotencyKey,
        ASSIGNED_BY_ID: options.responsibleId || undefined,
      },
      params: { REGISTER_SONET_EVENT: 'N' },
    },
  }
}

const NAME_LIMIT = 255

/**
 * Строка курса в лиде: название с кодом запуска, цена за слушателя, количество мест. Без привязки
 * к каталогу портала (PRODUCT_ID 0): менеджеру нужно видеть ровно выбор клиента. Корпоративная
 * группа — без цены (0), у вопроса строк нет.
 * @param {import('./integrations').CrmLead} lead
 */
export function toBitrix24Rows(lead) {
  if (!lead.course || lead.kind === 'question' || lead.kind === 'abandoned') return []
  const launch = lead.launch
  const extra = launch ? [launch.code, launch.period].filter(Boolean).join(', ') : ''
  const name = extra ? `${lead.course} (${extra})` : lead.course
  const price = lead.kind !== 'corporate' && launch?.price ? String(launch.price) : '0'
  return [
    {
      PRODUCT_ID: 0,
      PRODUCT_NAME: name.length > NAME_LIMIT ? `${name.slice(0, NAME_LIMIT - 1)}…` : name,
      PRICE: price,
      QUANTITY: lead.seats ?? 1,
      MEASURE_CODE: 796,
      MEASURE_NAME: 'шт',
    },
  ]
}

/**
 * Поиск лида по ключу заявки (crm.lead.list): сверка после обрыва связи и защита от дублей.
 * @param {string} idempotencyKey
 */
export function findLeadQuery(idempotencyKey) {
  return {
    filter: { ORIGINATOR_ID: ORIGINATOR, ORIGIN_ID: idempotencyKey },
    select: ['ID', 'ORIGINATOR_ID', 'ORIGIN_ID'],
    order: { ID: 'DESC' },
  }
}

/**
 * ID лида из ответа поиска — только если ключ совпал. Если портал не умеет фильтровать по ключу
 * и вернёт все лиды подряд, чужой лид не будет принят за наш.
 * @param {unknown} result
 * @param {string} idempotencyKey
 */
export function pickFoundLead(result, idempotencyKey) {
  if (!Array.isArray(result)) return null
  const found = result.find(
    (row) => row?.ORIGINATOR_ID === ORIGINATOR && row?.ORIGIN_ID === idempotencyKey,
  )
  return found?.ID ? String(found.ID) : null
}

/** Метка дела об открытии записи: по ней повтор понимает, что дело уже поставлено. */
export const OPENED_MARK = 'Открылась запись на курс'

/**
 * Срок дела — ближайшие 10:00 по Астане (UTC+5): ночная проверка ставит дело на это же утро,
 * дневная — на завтрашнее.
 */
export function todoDeadline(/** @type {Date} */ now) {
  const astana = new Date(now.getTime() + 5 * 3_600_000)
  if (astana.getUTCHours() >= 10) astana.setUTCDate(astana.getUTCDate() + 1)
  astana.setUTCHours(10, 0, 0, 0)
  return `${astana.toISOString().slice(0, 19)}+05:00`
}

/** Тип владельца дела в Битрикс24: 1 — лид (заявка резерва), 2 — сделка (заказ из корзины). */
export const OWNER_TYPE = /** @type {const} */ ({ lead: 1, deal: 2 })

/**
 * Дело менеджеру в лиде резерва или в сделке заказа: «Открылась запись — позвонить клиенту»
 * (crm.activity.todo.add). Описание — что открылось и отправлено ли письмо клиенту.
 * @param {{ leadId: string, ownerType?: 'lead' | 'deal', number: string, course: string,
 *   launch: string, name: string, phone: string, email: string, mailed: boolean, now: Date,
 *   responsibleId?: string }} input  leadId — номер лида или сделки
 */
export function toBitrix24Todo(input) {
  const description = [
    `${OPENED_MARK}: ${input.course}, ${input.launch}.`,
    `Клиент из резерва (${input.ownerType === 'deal' ? 'заказ' : 'заявка'} ${input.number}): ${input.name}, ${input.phone}${input.email ? `, ${input.email}` : ''}.`,
    input.mailed
      ? 'Сайт отправил клиенту письмо об открытии записи. Позвоните и подтвердите место.'
      : 'Письмо клиенту сайт не отправил (почта сайта не настроена или не сработала). Позвоните и сообщите сами.',
  ].join('\n')
  return {
    method: 'crm.activity.todo.add',
    params: {
      ownerTypeId: OWNER_TYPE[input.ownerType ?? 'lead'],
      ownerId: Number(input.leadId),
      deadline: todoDeadline(input.now),
      title: `${OPENED_MARK} — позвонить клиенту`,
      description,
      ...(input.responsibleId ? { responsibleId: Number(input.responsibleId) } : {}),
    },
  }
}

const FIELD_TYPES = {
  string: 'строка',
  integer: 'число',
  double: 'число',
  enumeration: 'список',
  boolean: 'да/нет',
  date: 'дата',
  datetime: 'дата и время',
  crm_status: 'справочник',
  url: 'ссылка',
}

/**
 * Поля лида портала строками для админки: свои поля (UF_CRM_…) и обязательные, у списков — варианты.
 * @param {Record<string, any>} fields Ответ crm.lead.fields.
 */
export function describeLeadFields(fields) {
  if (!fields || typeof fields !== 'object') return []
  return Object.entries(fields)
    .filter(([code, field]) => code.startsWith('UF_CRM_') || field?.isRequired)
    .map(([code, field]) => {
      const name = field?.formLabel || field?.listLabel || field?.title || code
      const type = FIELD_TYPES[field?.type] ?? field?.type ?? ''
      const items = Array.isArray(field?.items)
        ? `: ${field.items.map((item) => `${item.ID} = ${item.VALUE}`).join('; ')}`
        : ''
      const required = field?.isRequired ? ', обязательное' : ''
      return `${code} — ${name} (${type}${required})${items}`
    })
}

/**
 * Источники лида портала строками: «ID = название». Ответ crm.status.list для SOURCE.
 * @param {unknown} statuses
 */
export function describeSources(statuses) {
  if (!Array.isArray(statuses)) return []
  return statuses.map((row) => `${row.STATUS_ID} = ${row.NAME}`)
}
