// @ts-check
// Уведомления в Telegram-группу владельца и менеджера (GROWTH 3, 6; 15.12.2026): оплата, заказ,
// заявка, скачанная программа, брошенная корзина, неоплаченный заказ. Чистые функции без сети
// и базы: тексты сообщений, кнопки, поиск группы в ответе Telegram, тихие часы и повторы.

import { greetingName, whatsappLink } from './abandonedCart.mjs'
import { astanaClock } from './reminders.mjs'

/** Предел Telegram — 4096 знаков; запас на разметку. */
export const MESSAGE_MAX = 3800
const COMMENT_MAX = 500

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number} n */
export const kzt = (n) => `${money.format(n)} ₸`

/**
 * Текст для разметки HTML Telegram: имя или комментарий клиента не должны ломать сообщение.
 * @param {unknown} value
 */
export function esc(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

/** @typedef {{ text: string, url: string }} Button */
/** @typedef {{ text: string, buttons: Button[] }} TelegramMessage */

/**
 * Есть ли смысл в кнопке WhatsApp: городские номера Казахстана (71x, 72x) в WhatsApp не бывают.
 * @param {string} phone +77011234567
 */
export function canWhatsapp(phone) {
  return /^\+\d{10,15}$/.test(phone) && !/^\+77[12]/.test(phone)
}

/**
 * Кнопка «Написать в WhatsApp» с готовым первым сообщением.
 * @param {string} phone
 * @param {string} first имя для обращения, пусто — без имени
 * @param {string} message
 * @returns {Button[]}
 */
function whatsapp(phone, first, message) {
  if (!canWhatsapp(phone)) return []
  const hello = first ? `Здравствуйте, ${first}!` : 'Здравствуйте!'
  const text = `${hello} Это учебный центр «Лайн-Практик». ${message}`
  return [{ text: 'Написать в WhatsApp', url: whatsappLink(phone, text) }]
}

/**
 * Имя из формы заявки (одно поле «Имя»): обращаемся, только если вписано одно слово — иначе не
 * угадать, где имя, а где фамилия.
 * @param {string} name
 */
const requestName = (name) => (/^\S{2,}$/.test(name.trim()) ? name.trim() : '')

/** Пустая строка между событием и контактами (просто пустые строки join пропускает). */
const BLANK = ' '

/** @param {(string | number | null | undefined | false)[]} lines */
const join = (lines) => lines.filter(Boolean).join('\n')

/** @param {string} text @param {number} max */
const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text)

/** @param {boolean} test */
const testLine = (test) => (test ? '<i>Тестовая копия сайта</i>' : null)

/**
 * @typedef {object} OrderInput
 * @property {string} number
 * @property {boolean} test
 * @property {{ title: string, launch: string | null, seats: number, path: string }[]} items
 * @property {string} payment   способ оплаты словами
 * @property {boolean} [kaspiAsked]  картой не вышло — попросил счёт в Kaspi.kz на этот же заказ
 * @property {boolean} paying   в заказе есть что оплачивать (не только резерв и заявки)
 * @property {number} total
 * @property {number} payNow
 * @property {number} rest
 * @property {{ name: string, company: string | null, phone: string, email: string | null }} buyer
 * @property {string | null} comment
 * @property {string | null} promo
 * @property {string} adminUrl
 */

/** Что за строка заказа, если это не обычная оплата. */
const PATH_NOTES = /** @type {Record<string, string>} */ ({
  reserve: 'резерв',
  request: 'заявка без даты',
})

/** @param {OrderInput} order */
const courseLines = (order) =>
  order.items.map((item) => {
    const details = [
      item.launch ? esc(item.launch) : null,
      item.seats > 1 ? `мест: ${item.seats}` : null,
      PATH_NOTES[item.path] ?? null,
    ].filter(Boolean)
    return `• ${esc(item.title)}${details.length ? ` (${details.join(', ')})` : ''}`
  })

/** @param {OrderInput['buyer']} buyer */
const buyerLines = (buyer) => [
  esc([buyer.company, buyer.name].filter(Boolean).join(', ')),
  esc([buyer.phone, buyer.email].filter(Boolean).join(', ')),
]

/** @param {OrderInput} order */
const orderButton = (order) => ({ text: 'Открыть заказ', url: order.adminUrl })

/**
 * Оплата картой подтверждена банком.
 * @param {OrderInput} order
 * @param {{ amount: number, first: boolean, left: number }} paid  первые деньги по заказу или
 *   доплата; left — сколько осталось после этого платежа (не остаток из условий заказа)
 * @returns {TelegramMessage}
 */
export function paidMessage(order, { amount, first, left }) {
  const title = first ? (left > 0 ? 'Оплачена бронь' : 'Оплата') : 'Доплата получена'
  return {
    text: join([
      `✅ <b>${title}: ${kzt(amount)}</b>`,
      `Заказ ${esc(order.number)}`,
      ...courseLines(order),
      left > 0 ? `Остаток до старта: ${kzt(left)}` : 'Заказ оплачен полностью',
      first &&
        order.kaspiAsked &&
        '⚠️ Клиент просил счёт в Kaspi — теперь он не нужен: не выставляйте, а если выставили — отмените.',
      order.promo && `Промокод ${esc(order.promo)}`,
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [
      ...whatsapp(
        order.buyer.phone,
        greetingName(order.buyer.name),
        `Получили вашу оплату по заказу ${order.number}, спасибо! Отвечу на любые вопросы по обучению.`,
      ),
      orderButton(order),
    ],
  }
}

/**
 * @typedef {object} ManualPaid
 * @property {number} amount
 * @property {string} method   чем заплатили: «Kaspi», «Рассрочка Kaspi», «Счёт организации»
 * @property {string} by       кто отметил
 * @property {boolean} first   первые деньги по заказу (иначе — доплата)
 * @property {number} left     сколько осталось
 * @property {number} bonus    бонусы клиенту после полной оплаты; 0 — нет
 */

/**
 * Менеджер отметил оплату в админке: Kaspi, рассрочка, счёт организации (15.12.2026).
 * @param {OrderInput} order
 * @param {ManualPaid} mark
 * @returns {TelegramMessage}
 */
export function manualPaidMessage(order, mark) {
  const title = mark.first
    ? mark.left > 0
      ? 'Бронь или часть оплаты получена'
      : 'Оплата получена'
    : 'Доплата получена'
  return {
    text: join([
      `✅ <b>${title}: ${kzt(mark.amount)}</b>`,
      `Заказ ${esc(order.number)}, ${esc(mark.method)}`,
      ...courseLines(order),
      mark.left > 0 ? `Осталось оплатить: ${kzt(mark.left)}` : 'Заказ оплачен полностью',
      mark.bonus > 0 && `Положено бонусов: ${kzt(mark.bonus)}`,
      `Отметил: ${esc(mark.by)}`,
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [
      ...whatsapp(
        order.buyer.phone,
        greetingName(order.buyer.name),
        `Получили вашу оплату по заказу ${order.number}, спасибо! Отвечу на любые вопросы по обучению.`,
      ),
      orderButton(order),
    ],
  }
}

/**
 * Людей перевели в другую группу.
 * @param {OrderInput} order
 * @param {{ people: string[], from: string, to: string, by: string }} move
 * @returns {TelegramMessage}
 */
export function transferMessage(order, move) {
  return {
    text: join([
      '🔁 <b>Перевели в другую группу</b>',
      `Заказ ${esc(order.number)}`,
      move.people.length > 0 && `Кого: ${esc(move.people.join(', '))}`,
      `Было: ${esc(move.from)}`,
      `Стало: ${esc(move.to)}`,
      `Перевёл: ${esc(move.by)}`,
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [orderButton(order)],
  }
}

const CANCEL_TITLES = {
  cancel: 'Отметка об оплате отменена',
  refund: 'Деньги вернули клиенту',
  'refund-undone': 'Запись о возврате отменена',
}

/**
 * Менеджер отменил отметку или запись о возврате либо деньги вернули клиенту — целиком или частью.
 * @param {OrderInput} order
 * @param {{ amount: number, by: string, reason: string, what: keyof typeof CANCEL_TITLES, left: number }} cancel
 * @returns {TelegramMessage}
 */
export function cancelledMessage(order, cancel) {
  return {
    text: join([
      `↩️ <b>${CANCEL_TITLES[cancel.what]}: ${kzt(cancel.amount)}</b>`,
      `Заказ ${esc(order.number)}`,
      ...courseLines(order),
      `Причина: ${esc(cancel.reason)}`,
      `${cancel.what === 'refund' ? 'Записал' : 'Отменил'}: ${esc(cancel.by)}`,
      cancel.left > 0 && `Осталось оплатить: ${kzt(cancel.left)}`,
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [orderButton(order)],
  }
}

/**
 * Клиент заплатил и картой, и по-другому: пришло больше стоимости заказа.
 * @param {OrderInput} order
 * @param {{ received: number, total: number }} money
 * @returns {TelegramMessage}
 */
export function overpaidMessage(order, money) {
  return {
    text: join([
      `⚠️ <b>Пришло больше, чем стоит заказ: ${kzt(money.received)} вместо ${kzt(money.total)}</b>`,
      `Заказ ${esc(order.number)}: прошла оплата картой, а менеджер уже отметил другую оплату. Похоже, клиент заплатил дважды — проверьте и верните лишнее.`,
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [orderButton(order)],
  }
}

/**
 * Банк сообщил об оплате, но сумма или терминал не совпали.
 * @param {OrderInput} order
 * @param {number} amount
 * @returns {TelegramMessage}
 */
export function mismatchMessage(order, amount) {
  return {
    text: join([
      '⚠️ <b>Оплату нужно проверить</b>',
      `Заказ ${esc(order.number)}: банк сообщил об оплате, но данные не совпали с заказом (ждали ${kzt(amount)}). Проверьте платёж в кабинете Halyk.`,
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [orderButton(order)],
  }
}

/**
 * Новый заказ, которому нужен менеджер: Kaspi, счёт, резерв, заявка без даты.
 * @param {OrderInput} order
 * @returns {TelegramMessage}
 */
export function orderMessage(order) {
  return {
    text: join([
      order.paying
        ? `🧾 <b>Новый заказ: ${kzt(order.total)}</b>`
        : '📩 <b>Новая заявка из корзины</b>',
      `Заказ ${esc(order.number)}`,
      ...courseLines(order),
      order.paying && `Способ оплаты: ${esc(order.payment)}`,
      order.kaspiAsked && 'Картой не получилось — просит счёт в Kaspi.kz на этот же заказ',
      order.payNow > 0 && `К оплате сейчас: ${kzt(order.payNow)}`,
      order.promo && `Промокод ${esc(order.promo)}`,
      order.comment && `Комментарий: ${esc(cut(order.comment, COMMENT_MAX))}`,
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [
      ...whatsapp(
        order.buyer.phone,
        greetingName(order.buyer.name),
        order.paying
          ? `Получили ваш заказ ${order.number} — помогу с оплатой и записью.`
          : `Получили вашу заявку ${order.number} — расскажу про даты и условия.`,
      ),
      orderButton(order),
    ],
  }
}

/**
 * Заказ оформлен картой, но за час не оплачен.
 * @param {OrderInput} order
 * @param {{ mailed: boolean, payUrl: string | null }} extra
 * @returns {TelegramMessage}
 */
export function unpaidMessage(order, extra) {
  return {
    text: join([
      `⏳ <b>Заказ не оплачен: ${kzt(order.payNow)}</b>`,
      `Заказ ${esc(order.number)}: выбрал оплату картой, но не заплатил.`,
      ...courseLines(order),
      extra.mailed && 'Письмо со ссылкой на оплату клиенту отправлено.',
      BLANK,
      ...buyerLines(order.buyer),
      testLine(order.test),
    ]),
    buttons: [
      ...whatsapp(
        order.buyer.phone,
        greetingName(order.buyer.name),
        `Вы оформили заказ ${order.number}, но оплата не завершилась. Помочь?${extra.payUrl ? ` Оплатить можно по ссылке: ${extra.payUrl}` : ''}`,
      ),
      orderButton(order),
    ],
  }
}

/**
 * Заявка с формы: запись, резерв, обучение сотрудников, вопрос, программа курса, чат с Лайни.
 * @param {{ number: string, kind: string, kindLabel: string, test: boolean,
 *   course: string | null, launch: string | null, seats: number | null, name: string,
 *   phone: string, email: string | null, company: string | null, comment: string | null,
 *   chat: boolean, adminUrl: string }} request
 * @returns {TelegramMessage}
 */
export function requestMessage(request) {
  const program = request.kind === 'program'
  const course = request.course ? cut(request.course, 120) : null
  const about = course ? ` по курсу «${course}»` : ''
  return {
    text: join([
      program
        ? '📄 <b>Скачали программу курса</b>'
        : `📩 <b>Новая заявка: ${esc(request.chat ? 'вопрос из чата с Лайни' : request.kindLabel.toLowerCase())}</b>`,
      request.course && `• ${esc(request.course)}`,
      request.launch && esc(request.launch),
      request.seats && request.seats > 1 && `Человек: ${request.seats}`,
      request.comment && `Комментарий: ${esc(cut(request.comment, COMMENT_MAX))}`,
      BLANK,
      esc([request.company, request.name].filter(Boolean).join(', ')),
      esc([request.phone, request.email].filter(Boolean).join(', ')),
      `Заявка ${esc(request.number)}`,
      testLine(request.test),
    ]),
    buttons: [
      ...whatsapp(
        request.phone,
        requestName(request.name),
        program
          ? `Вы скачали программу курса${course ? ` «${course}»` : ''} на сайте l-p.kz — помочь подобрать группу или ответить на вопросы?`
          : `Получили вашу заявку${about} — расскажу подробнее и отвечу на вопросы.`,
      ),
      { text: 'Открыть заявку', url: request.adminUrl },
    ],
  }
}

/**
 * Брошенная корзина: вписал телефон, но за час не оформил заказ.
 * @param {{ name: string, phone: string, email: string | null, company: boolean,
 *   courses: string[], total: number, promo: string | null, mailed: boolean,
 *   restoreUrl: string, test: boolean }} draft
 * @returns {TelegramMessage}
 */
export function abandonedMessage(draft) {
  const about =
    draft.courses.length === 1 ? `курс «${cut(draft.courses[0] ?? '', 120)}»` : 'несколько курсов'
  return {
    text: join([
      `🛒 <b>Брошенная корзина${draft.total ? `: ${kzt(draft.total)}` : ''}</b>`,
      ...draft.courses.map((title) => `• ${esc(title)}`),
      draft.promo && `Промокод ${esc(draft.promo)}`,
      draft.mailed && 'Письмо со ссылкой на корзину клиенту отправлено.',
      BLANK,
      esc(draft.name || 'Имя не вписал') + (draft.company ? ' (организация)' : ''),
      esc([draft.phone, draft.email].filter(Boolean).join(', ')),
      testLine(draft.test),
    ]),
    buttons: [
      ...whatsapp(
        draft.phone,
        greetingName(draft.name),
        `Вы выбирали ${about} на сайте l-p.kz — помочь с записью? Корзина сохранена: ${draft.restoreUrl}`,
      ),
      { text: 'Открыть корзину клиента', url: draft.restoreUrl },
    ],
  }
}

/** С 22:00 до 8:00 по Астане сообщения приходят без звука: утром всё на месте, ночью никто не проснётся. */
const QUIET_FROM = 22 * 60
const QUIET_UNTIL = 8 * 60

/** @param {Date} now */
export function quietAt(now) {
  const { minutes } = astanaClock(now)
  return minutes >= QUIET_FROM || minutes < QUIET_UNTIL
}

/**
 * Длинный текст — на части по границам строк (каждая строка — законченная разметка).
 * @param {string} text
 * @param {number} [max]
 */
export function splitMessage(text, max = MESSAGE_MAX) {
  /** @type {string[]} */
  const parts = []
  let current = ''
  for (const line of text.split('\n')) {
    if (current && current.length + line.length + 1 > max) {
      parts.push(current.trim())
      current = ''
    }
    current = current ? `${current}\n${line}` : line
  }
  if (current.trim()) parts.push(current.trim())
  return parts
}

/** @typedef {{ id: string, title: string }} Group */

/** @param {unknown} value @returns {Record<string, unknown>} */
const asObject = (value) =>
  value && typeof value === 'object' ? /** @type {Record<string, unknown>} */ (value) : {}

/**
 * Группы, где сейчас есть бот, — из ответа getUpdates (Telegram хранит события сутки). Группа,
 * из которой бота убрали, не подходит; группа, ставшая супергруппой, получает новый номер.
 * @param {unknown} updates
 * @returns {Group[]}
 */
export function groupsFromUpdates(updates) {
  /** @type {Map<string, string>} */
  const found = new Map()
  for (const raw of Array.isArray(updates) ? updates : []) {
    const update = asObject(raw)
    const member = asObject(update.my_chat_member)
    const event = update.my_chat_member
      ? member
      : asObject(update.message ?? update.edited_message ?? update.callback_query)
    const chat = asObject(event.chat)
    if (chat.type !== 'group' && chat.type !== 'supergroup') continue
    const id = String(chat.id)
    const status = asObject(member.new_chat_member).status
    if (status === 'left' || status === 'kicked' || event.migrate_to_chat_id) {
      found.delete(id)
      if (event.migrate_to_chat_id)
        found.set(String(event.migrate_to_chat_id), String(chat.title ?? 'Группа'))
      continue
    }
    found.set(id, String(chat.title ?? 'Группа'))
  }
  return [...found].map(([id, title]) => ({ id, title }))
}

/**
 * Что записать после попытки отправки.
 * @param {number} before сколько попыток было раньше
 * @param {{ ok: true, id: string } | { ok: false, error: string }} result
 * @param {Date} now
 */
export function afterAttempt(before, result, now) {
  const attempts = before + 1
  if (result.ok)
    return {
      state: /** @type {const} */ ('sent'),
      attempts,
      sentAt: now.toISOString(),
      messageId: result.id,
      lastError: null,
    }
  return {
    state: /** @type {const} */ ('failed'),
    attempts,
    lastError: result.error.slice(0, 300),
  }
}

/**
 * Ошибка Telegram простыми словами — для страницы «Telegram» в админке.
 * @param {number} status
 * @param {string} description
 */
export function telegramProblem(status, description) {
  if (status === 401 || status === 404)
    return 'Telegram не принял токен: проверьте TELEGRAM_BOT_TOKEN на Vercel (скопируйте у @BotFather заново) и сделайте Redeploy.'
  if (status === 403) return 'Бота убрали из группы. Добавьте его снова и нажмите «Найти группу».'
  if (status === 409 && /other getUpdates/i.test(description))
    return 'Поиск совпал с плановой проверкой сайта. Нажмите кнопку ещё раз.'
  if (status === 409)
    return 'Этим ботом уже пользуется другой сервис. Нужен отдельный бот для сайта l-p.kz.'
  if (status === 429) return 'Telegram просит подождать: слишком много сообщений подряд.'
  if (/chat not found/i.test(description))
    return 'Группа не найдена: возможно, её удалили. Нажмите «Найти группу».'
  if (/not enough rights|have no rights/i.test(description))
    return 'У бота нет права писать в группу: разрешите участникам отправлять сообщения или сделайте бота администратором.'
  return `Telegram ответил ошибкой ${status}: ${description || 'без пояснения'}`
}

/**
 * Анкета слушателя (18.12.2026): оценки и отзыв. Оценка ниже 4 — помечена, чтобы менеджер
 * успел позвонить, пока человек не написал отзыв в другом месте.
 * @param {{ name: string, course: string, company: string, ratings: [string, number][],
 *   review: string, publishOk: boolean, videoOk: boolean, adminUrl: string }} survey
 * @returns {TelegramMessage}
 */
export function surveyMessage(survey) {
  const low = survey.ratings.some(([, value]) => value < 4)
  return {
    text: join([
      `${low ? '⚠️' : '📝'} <b>Анкета слушателя${low ? ': есть низкая оценка' : ''}</b>`,
      `• ${esc(survey.course)}`,
      esc([survey.name, survey.company].filter(Boolean).join(', ')),
      BLANK,
      ...survey.ratings.map(([label, value]) => `${esc(label)}: ${value}${value < 4 ? ' ❗' : ''}`),
      BLANK,
      `Отзыв: ${esc(cut(survey.review, COMMENT_MAX))}`,
      survey.publishOk && 'Разрешил(а) опубликовать — черновик отзыва уже в админке.',
      survey.videoOk && 'Готов(а) записать видео- или аудиоотзыв.',
    ]),
    buttons: [{ text: 'Открыть анкету', url: survey.adminUrl }],
  }
}

/**
 * Организация вписала сотрудников после оплаты (25.12.2026).
 * @param {{ number: string, company: string, courses: string[], names: string[], left: number,
 *   test: boolean, adminUrl: string }} input
 * @returns {TelegramMessage}
 */
export function peopleMessage(input) {
  return {
    text: join([
      `👥 <b>Организация вписала сотрудников</b>${input.test ? ' (тест)' : ''}`,
      esc(input.company),
      ...input.courses.map((title) => `• ${esc(title)}`),
      BLANK,
      ...input.names.map((name) => esc(name)),
      input.left > 0 ? `Ещё не вписано: ${input.left}` : 'Все места заполнены.',
      `Заказ ${esc(input.number)}`,
    ]),
    buttons: [{ text: 'Открыть заказ', url: input.adminUrl }],
  }
}
