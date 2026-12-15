// @ts-check
// Утренняя сводка для Telegram: те же данные, что в письме (morningSummary.mjs), но короче —
// читают с телефона. Рядом с каждым телефоном — ссылка на переписку в WhatsApp.

import { canWhatsapp, esc, kzt } from './telegram.mjs'

/** Больше в сообщении не показываем: полный список — в админке. */
const LIST_MAX = 15

/** @param {string} phone */
const contact = (phone) =>
  canWhatsapp(phone)
    ? `${esc(phone)} (<a href="https://wa.me/${phone.replace(/\D/g, '')}">WhatsApp</a>)`
    : esc(phone)

/**
 * Раздел сводки: заголовок с числом и строки; пустой раздел не показываем.
 * @template T
 * @param {string} title
 * @param {T[]} items
 * @param {(item: T) => string} line
 */
function section(title, items, line) {
  if (!items.length) return []
  return [
    '',
    `<b>${title}: ${items.length}</b>`,
    ...items.slice(0, LIST_MAX).map((item) => `• ${line(item)}`),
    ...(items.length > LIST_MAX ? [`и ещё ${items.length - LIST_MAX} — в админке`] : []),
  ]
}

/**
 * @param {import('./morningSummary.mjs').SummaryInput} input
 * @returns {import('./telegram.mjs').TelegramMessage}
 */
export function telegramSummary(input) {
  const paid = input.orders.filter((order) => order.paid)
  const waiting = input.orders.filter((order) => !order.paid)
  const lost = input.drafts.filter((draft) => !draft.ordered)
  const sum = paid.reduce((total, order) => total + order.paidAmount, 0)
  const quiet = !input.orders.length && !input.requests.length && !lost.length
  const lines = [
    `☀️ <b>Сводка сайта${sum ? `: оплачено ${kzt(sum)}` : ''}</b>`,
    esc(input.period.charAt(0).toUpperCase() + input.period.slice(1)),
    ...(quiet ? ['', 'Новых оплат, заказов и заявок не было.'] : []),
    ...section(
      '✅ Оплаты',
      paid,
      (order) =>
        `${kzt(order.paidAmount)}${order.booking ? ' (бронь)' : ''}, ${esc(order.courses)}, ${esc(order.buyer)}, ${contact(order.phone)}, ${esc(order.number)}`,
    ),
    ...section(
      '🧾 Заказы без оплаты',
      waiting,
      (order) =>
        `${order.total ? `${kzt(order.total)}, ` : ''}${esc(order.payment)}, ${esc(order.courses)}, ${esc(order.buyer)}, ${contact(order.phone)}, ${esc(order.number)}`,
    ),
    ...section(
      '📩 Заявки',
      input.requests,
      (request) =>
        `${esc(request.kind)}${request.course ? `, ${esc(request.course)}` : ''}, ${esc(request.name)}, ${contact(request.phone)}`,
    ),
    ...section(
      '🛒 Брошенные корзины',
      lost,
      (draft) =>
        `${draft.total ? `${kzt(draft.total)}, ` : ''}${esc(draft.courses)}, ${esc(draft.name || 'без имени')}, ${contact(draft.phone)}`,
    ),
    ...(input.crmFailed
      ? ['', `⚠️ Не дошли до Битрикс24: ${input.crmFailed}. Админка → «Битрикс24 и заявки».`]
      : []),
    ...(input.test ? ['', '<i>Тестовая копия сайта</i>'] : []),
  ]
  return { text: lines.join('\n'), buttons: [{ text: 'Открыть админку', url: input.adminUrl }] }
}
