// @ts-check
// Письмо клиенту об оплате: картой (подтвердил банк) или по отметке менеджера — бронь, вся
// сумма, доплата остатка, одобренная рассрочка Kaspi. Только текст, отправка — src/lib/paidMail.ts.

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number} n */
const kzt = (n) => `${money.format(n)} ₸`

/**
 * @param {object} input
 * @param {string} input.number
 * @param {number} input.amount
 * @param {number} input.left            сколько осталось после этой оплаты
 * @param {boolean} input.first          первые деньги по заказу (иначе — доплата)
 * @param {boolean} input.card           оплата картой на сайте
 * @param {string | null} input.cardMask
 * @param {boolean} input.credit         рассрочка Kaspi
 * @param {boolean} [input.bonus]        оплата бонусами
 * @param {string | null} [input.cabinet] строка о личном кабинете
 * @param {boolean} input.test           тестовая копия сайта
 * @param {string[]} input.calendar      строки «Добавить в календарь»
 */
export function paidLetter(input) {
  const { number, left, first } = input
  const test = !input.test
    ? ''
    : input.card
      ? ' (тестовая копия сайта, деньги не списывались)'
      : ' (тестовая копия сайта)'
  const sum = `${kzt(input.amount)}${input.cardMask ? `, карта ${input.cardMask}` : ''}`
  const head = input.credit
    ? `Рассрочка Kaspi по заказу ${number} одобрена${test}: ${sum}.`
    : input.bonus
      ? `По заказу ${number} списаны ваши бонусы${test}: ${sum}.`
      : first
        ? `Оплата по заказу ${number} получена${test}: ${sum}.`
        : `Доплата по заказу ${number} получена${test}: ${sum}.`
  const state =
    left > 0
      ? `Остаток — ${kzt(left)} — до старта курса.`
      : first
        ? 'Заказ оплачен полностью. Менеджер свяжется с вами и подтвердит места в группе.'
        : 'Заказ оплачен полностью, больше ничего платить не нужно.'
  const subject = input.credit
    ? `Рассрочка одобрена: заказ ${number}`
    : input.bonus
      ? `Оплата бонусами: заказ ${number}`
      : `${first ? 'Оплата' : 'Доплата'} получена: заказ ${number}`
  const text = [
    'Здравствуйте!',
    '',
    head,
    '',
    state,
    '',
    ...(input.cabinet ? [input.cabinet, ''] : []),
    ...(first && input.calendar.length ? [...input.calendar, ''] : []),
    ...(first
      ? left > 0
        ? [
            'Ссылка на онлайн-занятия и записи откроются после полной оплаты. Накануне пришлём напоминание.',
          ]
        : ['Накануне старта и в день начала пришлём напоминание со ссылкой на занятие или адресом.']
      : ['Накануне старта пришлём напоминание.']),
    '',
    'Если есть вопросы — просто ответьте на это письмо.',
    '',
    'Учебный центр «Лайн-Практик», l-p.kz',
  ].join('\n')
  return { subject, text }
}
