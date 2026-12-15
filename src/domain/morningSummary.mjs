// @ts-check
// Утренняя сводка (GROWTH 6, 14.12.2026): в 8:00 по Астане владельцу и менеджеру на почту — что
// пришло с сайта со вчерашних 8:00: оплаты, заказы, заявки, брошенные корзины, сбои передачи
// в Битрикс24. Номера заказов — чтобы найти их в админке и Битрикс24.

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number} n */
const kzt = (n) => `${money.format(n)} ₸`

/**
 * Деньги за период: оплата картой (подтвердил банк) или отметка менеджера (Kaspi, рассрочка, счёт).
 * @typedef {object} SummaryPayment
 * @property {string} number
 * @property {number} amount
 * @property {string} how        чем заплатили: «картой», «Kaspi»…
 * @property {number} left       сколько осталось по заказу
 * @property {string} courses
 * @property {string} buyer
 * @property {string} phone
 * @property {string | null} promo
 */

/**
 * Старт в ближайшие дни, а остаток не доплачен.
 * @typedef {object} SummaryDebt
 * @property {string} number
 * @property {number} left
 * @property {string} start      «18.12»
 * @property {string} courses
 * @property {string} buyer
 * @property {string} phone
 */

/**
 * @typedef {object} SummaryOrder
 * @property {string} number
 * @property {string} buyer
 * @property {string} phone
 * @property {string} courses
 * @property {number} total
 * @property {boolean} waiting    деньги ещё не пришли (и заказ не закрыт)
 * @property {string} payment     способ оплаты словами
 * @property {string | null} promo
 */

/**
 * @typedef {object} SummaryInput
 * @property {string} period       «с 14.12 8:00 до 15.12 8:00»
 * @property {SummaryPayment[]} payments
 * @property {SummaryDebt[]} debts
 * @property {SummaryOrder[]} orders   оформлены за период
 * @property {{ number: string, kind: string, name: string, phone: string, course: string | null }[]} requests
 * @property {{ name: string, phone: string, courses: string, total: number, ordered: boolean }[]} drafts
 * @property {number} crmFailed    записей очереди Битрикс24, которые не дошли
 * @property {string} adminUrl
 * @property {boolean} test        тестовая копия сайта
 */

/**
 * Письмо сводки: тема с главными цифрами и текст.
 * @param {SummaryInput} input
 */
export function morningSummary(input) {
  const { payments, debts } = input
  const paidSum = payments.reduce((sum, payment) => sum + payment.amount, 0)
  const waiting = input.orders.filter((order) => order.waiting)
  const lost = input.drafts.filter((draft) => !draft.ordered)
  const head = [
    `оплат ${payments.length}${paidSum ? ` на ${kzt(paidSum)}` : ''}`,
    `заказов ${input.orders.length}`,
    `заявок ${input.requests.length}`,
  ]
  if (lost.length) head.push(`брошенных корзин ${lost.length}`)
  const subject = `${input.test ? '[ТЕСТ] ' : ''}Сайт l-p.kz за ночь: ${head.join(', ')}`

  const blocks = [[`Сводка сайта l-p.kz ${input.period}.`]]
  if (input.test) blocks[0]?.push('Это тестовая копия сайта: заказы и оплаты ненастоящие.')
  blocks.push([
    `Оплаты: ${payments.length}${paidSum ? `, всего ${kzt(paidSum)}` : ''}`,
    ...payments.map(
      (item) =>
        `— ${item.number}: ${kzt(item.amount)} (${item.how}${item.left ? `, осталось ${kzt(item.left)}` : ''}), ${item.courses}, ${item.buyer}, ${item.phone}${item.promo ? `, промокод ${item.promo}` : ''}`,
    ),
  ])
  if (debts.length)
    blocks.push([
      `Скоро старт, а остаток не доплачен: ${debts.length}`,
      ...debts.map(
        (item) =>
          `— ${item.number}: осталось ${kzt(item.left)}, старт ${item.start}, ${item.courses}, ${item.buyer}, ${item.phone}`,
      ),
    ])
  blocks.push([
    `Новые заказы, по которым ждём оплату: ${waiting.length}`,
    ...waiting.map(
      (order) =>
        `— ${order.number}: ${order.payment}${order.total ? `, ${kzt(order.total)}` : ''}, ${order.courses}, ${order.buyer}, ${order.phone}${order.promo ? `, промокод ${order.promo}` : ''}`,
    ),
  ])
  blocks.push([
    `Заявки: ${input.requests.length}`,
    ...input.requests.map(
      (request) =>
        `— ${request.number}: ${request.kind}${request.course ? `, ${request.course}` : ''}, ${request.name}, ${request.phone}`,
    ),
  ])
  blocks.push([
    `Брошенные корзины (вписали телефон, но не оформили): ${lost.length}`,
    ...lost.map(
      (draft) =>
        `— ${draft.name || 'без имени'}, ${draft.phone}: ${draft.courses}${draft.total ? `, ${kzt(draft.total)}` : ''}`,
    ),
    ...(lost.length ? ['Каждой ушёл лид в Битрикс24 с кнопкой WhatsApp.'] : []),
  ])
  if (input.crmFailed)
    blocks.push([
      `Внимание: ${input.crmFailed} заявок или заказов не дошли до Битрикс24 — админка → «Сервис» → «Битрикс24 и заявки».`,
    ])
  blocks.push([`Админка: ${input.adminUrl}`])
  return { subject, text: blocks.map((block) => block.join('\n')).join('\n\n') }
}
