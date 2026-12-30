// @ts-check
// Заявки сайта учебного центра (этап 3): запись на курс, резерв, корпоративный запуск, вопрос.
// Чистые функции без базы: проверка формы (та же в браузере и на сервере), номер заявки и данные
// для CRM. Название курса, даты и цену запуска подставляет сервер из базы — от клиента берутся
// только адрес курса и ID запуска.

import { normalizePhone } from './phone.mjs'

export const CONSENT_VERSION = 'lp-2026-12-03'
export const CONSENT_TEXT =
  'Даю согласие на обработку моих персональных данных для ответа на эту заявку.'

export const REQUEST_KINDS = /** @type {const} */ ([
  'signup',
  'reserve',
  'corporate',
  'question',
  'program',
])

/** @typedef {typeof REQUEST_KINDS[number]} RequestKind */

/** Что за заявка — так её видит менеджер в названии лида и в админке. */
export const KIND_LABELS = /** @type {const} */ ({
  signup: 'Запись на курс',
  reserve: 'Резерв на курс',
  corporate: 'Корпоративный запуск',
  question: 'Вопрос',
  program: 'Программа курса',
})

/** Корпоративная группа — от 5 человек (ТЗ). */
export const CORPORATE_MIN = 5
const SEATS_MAX = 50
const GROUP_MAX = 300
const COMMENT_MAX = 1000
const QUESTION_MIN = 5

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const SLUG = /^[a-z0-9-]{1,120}$/

/** @param {unknown} value */
function text(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
}

/** @param {string} value */
function hasControl(value) {
  for (const char of value) {
    const code = char.codePointAt(0) ?? 0
    if ((code < 32 && code !== 9 && code !== 10) || code === 127) return true
  }
  return false
}

/**
 * Почта обязательна для резерва: на неё придёт письмо, когда откроется запись (ТЗ).
 * @param {RequestKind | undefined} kind
 */
export function emailRequired(kind) {
  return kind === 'reserve'
}

/**
 * Сколько человек: на запуск — мест от 1, корпоративная группа — от 5.
 * @param {RequestKind | undefined} kind
 */
export function seatsRange(kind) {
  if (kind === 'corporate') return { min: CORPORATE_MIN, max: GROUP_MAX, initial: CORPORATE_MIN }
  if (kind === 'signup' || kind === 'reserve') return { min: 1, max: SEATS_MAX, initial: 1 }
  return null
}

/**
 * Поля, которые человек заполняет сам. Ошибки — короткими фразами под полями.
 * @param {Record<string, unknown>} input
 * @param {RequestKind | undefined} kind
 * @param {Record<string, string>} errors
 */
function checkFields(input, kind, errors) {
  const name = text(input.name)
  if (name.length < 2 || name.length > 100 || hasControl(name))
    errors.name = 'Укажите имя: от 2 до 100 символов'
  const phone = normalizePhone(input.phone)
  if (!phone) errors.phone = 'Укажите телефон, например +7 701 123-45-67'
  const email = text(input.email).toLowerCase()
  if (email && (email.length > 254 || !EMAIL.test(email)))
    errors.email = 'Проверьте почту, например name@company.kz'
  else if (!email && emailRequired(kind))
    errors.email = 'Укажите почту: на неё придёт письмо, когда откроется запись'
  const company = text(input.company)
  if (company.length > 200 || hasControl(company))
    errors.company = 'Название организации не длиннее 200 знаков'
  const range = seatsRange(kind)
  let seats = null
  if (range) {
    seats = input.seats == null || input.seats === '' ? range.initial : Number(input.seats)
    if (!Number.isInteger(seats) || seats < range.min || seats > range.max)
      errors.seats =
        kind === 'corporate'
          ? `Группа — от ${range.min} человек`
          : `Количество мест — от ${range.min} до ${range.max}`
  }
  const comment =
    typeof input.comment === 'string' ? input.comment.replace(/\r\n?/g, '\n').trim() : ''
  if (comment.length > COMMENT_MAX || hasControl(comment))
    errors.comment = `Не длиннее ${COMMENT_MAX} символов`
  // Из чата с Лайни вопрос — сама переписка: комментарий необязателен.
  else if (kind === 'question' && comment.length < QUESTION_MIN && !input.conversationId)
    errors.comment = 'Напишите вопрос хотя бы парой слов'
  if (input.consent !== true)
    errors.consent = 'Отметьте согласие на обработку данных — без него заявку не отправить'
  return { name, phone: phone ?? '', email, company, seats, comment }
}

/** @param {unknown} raw */
function asObject(raw) {
  return raw && typeof raw === 'object' && !Array.isArray(raw)
    ? /** @type {Record<string, unknown>} */ (raw)
    : {}
}

/**
 * Проверка только полей формы — мгновенные подсказки в браузере.
 * @param {unknown} raw
 * @returns {{ ok: true } | { ok: false, errors: Record<string, string> }}
 */
export function validateFields(raw) {
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  checkFields(
    input,
    REQUEST_KINDS.find((k) => k === input.kind),
    errors,
  )
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true }
}

/**
 * @typedef {object} CourseRequest
 * @property {string} idempotencyKey
 * @property {RequestKind} kind
 * @property {string | null} course  Адрес курса (slug); у вопроса и обучения сотрудников может не быть.
 * @property {number | null} launch  ID запуска — у записи и резерва, если выбран конкретный.
 * @property {string} name
 * @property {string} phone  +77011234567
 * @property {string} email  Пустая строка — не указана.
 * @property {string} company
 * @property {number | null} seats  Мест или человек в группе; у вопроса — null.
 * @property {string} comment
 * @property {string | null} page  Страница, откуда пришёл человек (адрес сайта).
 * @property {string | null} conversationId  Заявка из чата с Лайни: ключ разговора (UUID).
 */

/**
 * Полная проверка заявки на сервере.
 * @param {unknown} raw
 * @returns {{ ok: true, value: CourseRequest } | { ok: false, errors: Record<string, string> }}
 */
export function validateRequest(raw) {
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  const idempotencyKey = typeof input.idempotencyKey === 'string' ? input.idempotencyKey : ''
  if (!UUID.test(idempotencyKey))
    errors.form = 'Не удалось подготовить форму. Обновите страницу и попробуйте ещё раз.'
  const kind = REQUEST_KINDS.find((k) => k === input.kind)
  if (!kind) errors.form = 'Некорректный тип заявки'
  const course = typeof input.course === 'string' && SLUG.test(input.course) ? input.course : null
  // Без курса — вопрос и обучение сотрудников (ссылка с главной и из меню).
  if (kind && kind !== 'question' && kind !== 'corporate' && !course) errors.form = 'Не выбран курс'
  const launchValue = input.launch == null || input.launch === '' ? null : Number(input.launch)
  const launch =
    launchValue !== null && Number.isSafeInteger(launchValue) && launchValue > 0
      ? launchValue
      : null
  if (launchValue !== null && launch === null) errors.form = 'Некорректный запуск курса'
  const page =
    typeof input.page === 'string' && /^\/[^\s<>"]{0,200}$/.test(input.page) ? input.page : null
  // Из чата с Лайни: переписку и собранное сервер берёт из своей базы по ключу разговора.
  const conversationId =
    typeof input.conversationId === 'string' && UUID.test(input.conversationId)
      ? input.conversationId.toLowerCase()
      : null
  const fields = checkFields(input, kind, errors)
  if (Object.keys(errors).length || !kind) return { ok: false, errors }
  return {
    ok: true,
    value: {
      idempotencyKey: idempotencyKey.toLowerCase(),
      kind,
      course,
      // Запуск выбирают только при записи и резерве; у корпоративной группы и вопроса — без дат.
      launch: kind === 'signup' || kind === 'reserve' ? launch : null,
      page,
      conversationId,
      ...fields,
    },
  }
}

/**
 * Номер заявки: LP-20261203-K7M2P. Дата по времени Астаны.
 * @param {Date} now
 * @param {(max: number) => number} randomIndex
 */
export function makeRequestNumber(now, randomIndex) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const date = new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10)
  let tail = ''
  for (let i = 0; i < 5; i++) tail += alphabet[randomIndex(alphabet.length)]
  return `LP-${date.replaceAll('-', '')}-${tail}`
}

/**
 * Запуск, как его видит менеджер: код, даты, формат, цена за слушателя.
 * @typedef {{ id: number, code: string | null, period: string, format: string, price: number | null }} LaunchInfo
 */

/**
 * Данные для CRM (src/domain/integrations.ts, CrmLead). Сумма лида — цена запуска × места,
 * только если цена известна (у корпоративной группы и вопроса суммы нет).
 * chat — заявка из чата с Лайни: собранное ею и переписка (src/lib/courseRequest.ts).
 * @param {{ number: string, request: CourseRequest, courseTitle: string | null,
 *   launch: LaunchInfo | null, consentAt: string, button: string, subscribed: boolean,
 *   chat?: { summary: { title: string, value: string }[],
 *     messages: { role: 'user' | 'assistant', content: string }[] } }} input
 */
export function toCrmLead({
  number,
  request,
  courseTitle,
  launch,
  consentAt,
  button,
  subscribed,
  chat,
}) {
  const price = request.kind !== 'corporate' && launch?.price ? launch.price : 0
  return {
    idempotencyKey: request.idempotencyKey,
    orderNumber: number,
    kind: request.kind,
    kindLabel: chat ? 'Вопрос из чата с Лайни' : KIND_LABELS[request.kind],
    course: courseTitle,
    launch: launch
      ? { code: launch.code, period: launch.period, format: launch.format, price: launch.price }
      : null,
    seats: request.seats,
    contact: {
      name: request.name,
      phone: request.phone,
      ...(request.email ? { email: request.email } : {}),
    },
    company: request.company || null,
    comment: request.comment || null,
    subscribed,
    consent: { accepted: true, at: consentAt, version: CONSENT_VERSION },
    source: { button, page: request.page },
    totalKzt: price && request.seats ? String(price * request.seats) : '0',
    ...(chat ? { chat } : {}),
  }
}
