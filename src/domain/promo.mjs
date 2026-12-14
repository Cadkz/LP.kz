// @ts-check
// Промокоды (GROWTH 7, 14.12.2026): для рекламы, вебинаров и партнёров. Скидка — процент или сумма
// с каждого места, срок действия, лимит использований, при желании — только на выбранные курсы.
// Скидка уменьшает цену курса из расписания (до наценки рассрочки): дальше всё считается как
// обычно — цена с наценкой, бонусы, бронь, рассрочка. Чистые функции: одни и те же для корзины и
// сервера, деньги считает только сервер.

const CODE = /^[A-Z0-9][A-Z0-9_-]{2,29}$/

/**
 * Код из поля корзины: без пробелов, заглавными. Не похож на промокод — пустая строка.
 * @param {unknown} value
 */
export function normalizePromo(value) {
  const code = typeof value === 'string' ? value.replace(/\s+/g, '').toUpperCase() : ''
  return CODE.test(code) ? code : ''
}

/**
 * @typedef {object} Promo
 * @property {string} code
 * @property {boolean} active
 * @property {'percent' | 'amount'} kind
 * @property {number} value             процент (1–90) или тенге с места
 * @property {string | null} validFrom  ГГГГ-ММ-ДД по Астане, включительно
 * @property {string | null} validUntil ГГГГ-ММ-ДД по Астане, включительно
 * @property {number | null} maxUses    сколько заказов можно оформить; null — без лимита
 * @property {number} uses              сколько заказов уже оформлено
 * @property {number[]} courses         пусто — на все курсы
 */

/** @param {string} day ГГГГ-ММ-ДД */
const dayLabel = (day) => day.split('-').reverse().join('.')

/**
 * Почему промокод сейчас не подходит; null — подходит. Сообщения — для покупателя.
 * @param {Promo | null} promo
 * @param {string} today ГГГГ-ММ-ДД по Астане
 */
export function promoProblem(promo, today) {
  if (!promo) return 'Такого промокода нет. Проверьте, нет ли опечатки.'
  if (!promo.active || !(promo.value > 0)) return 'Этот промокод больше не действует.'
  if (promo.validFrom && promo.validFrom > today)
    return `Промокод начнёт действовать ${dayLabel(promo.validFrom)}.`
  if (promo.validUntil && promo.validUntil < today) return 'Срок действия промокода закончился.'
  if (promo.maxUses && promo.uses >= promo.maxUses)
    return 'Промокод уже использовали максимальное число раз.'
  return null
}

/**
 * Действует ли промокод на курс.
 * @param {Pick<Promo, 'courses'>} promo
 * @param {number} courseId
 */
export const promoFits = (promo, courseId) =>
  !promo.courses.length || promo.courses.includes(courseId)

/**
 * Цена курса из расписания после скидки: процент — вверх до тенге, сумма — не ниже 1 ₸.
 * @param {number} base цена за слушателя без наценки
 * @param {Pick<Promo, 'kind' | 'value'>} promo
 */
export function promoBase(base, promo) {
  if (!(base > 0) || !(promo.value > 0)) return base
  if (promo.kind === 'percent') {
    const percent = Math.min(Math.max(Math.round(promo.value), 1), 90)
    return Math.ceil((base * (100 - percent)) / 100)
  }
  return Math.max(base - Math.round(promo.value), 1)
}

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })

/**
 * Скидка словами: «−10 %», «−20 000 ₸ с каждого места».
 * @param {Pick<Promo, 'kind' | 'value'>} promo
 */
export function promoLabel(promo) {
  return promo.kind === 'percent'
    ? `−${Math.round(promo.value)} %`
    : `−${money.format(Math.round(promo.value))} ₸ с каждого места`
}
