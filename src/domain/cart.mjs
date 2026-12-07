// @ts-check
// Корзина (решения 07.12): несколько курсов в одном заказе, у каждого свой путь —
// оплатить сразу, с подтверждением менеджера, резерв, заявка без даты. Рассрочка Kaspi — по
// настройкам из админки. Чистые функции без базы: одни и те же в браузере (показ) и на сервере
// (расчёт, который идёт в заказ). Цены берёт сервер из базы, клиент передаёт только ID и места.

/** @typedef {'pay' | 'confirm' | 'reserve' | 'request'} CartPath */

export const CART_PATHS = /** @type {const} */ (['pay', 'confirm', 'reserve', 'request'])

/** Как путь курса видит покупатель: метка и что будет дальше. */
export const CART_PATH_TEXT = /** @type {const} */ ({
  pay: {
    label: 'Можно оплатить сейчас',
    note: 'Места есть. Оплатите полностью или внесите бронь — место закрепим за вами сразу после оплаты.',
  },
  confirm: {
    label: 'Сначала подтвердит менеджер',
    note: 'Менеджер проверит, есть ли места, и пришлёт ссылку или счёт — на всю сумму или на бронь. Обычно в течение рабочего дня.',
  },
  reserve: {
    label: 'Резерв — без оплаты',
    note: 'Запись ещё не открыта, платить не нужно. Напишем, когда откроется, и менеджер свяжется с вами.',
  },
  request: {
    label: 'Заявка — дата не назначена',
    note: 'Дат в расписании пока нет. Менеджер подберёт ближайшую группу или соберёт группу под вас.',
  },
})

/**
 * Путь курса в корзине: нет запуска — заявка; запуск далеко (резерв) — резерв; запись открыта —
 * сразу к оплате, если у курса стоит галочка «Можно оплатить сразу», иначе — с подтверждением.
 * @param {{ state: 'sale' | 'reserve' | 'running' | null, payNow: boolean }} input
 * @returns {CartPath}
 */
export function cartPath({ state, payNow }) {
  if (!state || state === 'running') return 'request'
  if (state === 'reserve') return 'reserve'
  return payNow ? 'pay' : 'confirm'
}

/** Пути, за которые берутся деньги (сразу или после подтверждения). */
export const PAID_PATHS = /** @type {const} */ (['pay', 'confirm'])

/**
 * Настройки рассрочки Kaspi по умолчанию (владелец, 07.12): от 150 000 ₸ за слушателя,
 * 12 месяцев, наценка 15,5 %, без наценки — Revit и Civil 3D. В админке их можно поменять.
 */
export const INSTALLMENT_DEFAULTS = Object.freeze({
  minPrice: 150_000,
  months: 12,
  markup: 15.5,
  noMarkup: Object.freeze(['revit', 'civil 3d']),
})

/**
 * @typedef {{ minPrice: number, months: number, markup: number, noMarkup: readonly string[] }} InstallmentSettings
 * @typedef {{ months: number, markup: number }} InstallmentRule
 */

/**
 * Правило рассрочки для курса: null — рассрочки нет (цена за слушателя ниже порога). Наценки нет,
 * если в названиях программ курса есть слово из списка «без наценки». Срок курса (акция) важнее
 * общего.
 * @param {number | null} price цена за слушателя
 * @param {string[]} names названия программ курса (и сам курс, если программ нет)
 * @param {InstallmentSettings} settings
 * @param {number | null} [monthsOverride]
 * @returns {InstallmentRule | null}
 */
export function installmentRule(price, names, settings, monthsOverride = null) {
  if (!price || price < settings.minPrice) return null
  const months = monthsOverride && monthsOverride >= 2 ? monthsOverride : settings.months
  if (!months || months < 2) return null
  const lower = names.map((name) => name.toLowerCase())
  const free = settings.noMarkup.some((word) =>
    lower.some((name) => name.includes(word.toLowerCase())),
  )
  return { months, markup: free ? 0 : settings.markup }
}

/**
 * Сумма и платёж в месяц по рассрочке: наценка в десятых долях процента целыми числами,
 * вверх до тенге. paid — уже оплачено бронью: в рассрочку идёт остаток.
 * @param {number} price
 * @param {number} seats
 * @param {InstallmentRule} rule
 * @param {number} [paid]
 */
export function installmentPlan(price, seats, rule, paid = 0) {
  const base = price * seats - paid
  const tenths = Math.round(rule.markup * 10)
  const total = Math.ceil((base * (1000 + tenths)) / 1000)
  return {
    months: rule.months,
    total,
    monthly: Math.ceil(total / rule.months),
    markup: rule.markup,
  }
}

/** @typedef {'full' | 'booking'} PayMode */

/**
 * Бронь места (владелец, 07.12): курс от 150 000 ₸ за слушателя — 20 000 ₸ за место, дешевле —
 * 10 000 ₸. Остаток — до начала курса. Потом эти числа переедут в настройки админки.
 */
export const BOOKING_DEFAULTS = Object.freeze({
  threshold: 150_000,
  high: 20_000,
  low: 10_000,
  /** Бесплатная отмена брони — не позже стольких дней до старта (предложение, ждёт владельца). */
  cancelDays: 5,
})

/** Условия брони одной строкой — рядом с выбором и у цены курса. */
export const BOOKING_TERMS = `Бронь входит в стоимость курса — потом доплачиваете только остаток. Передумали — вернём бронь полностью, если отмените не позже чем за ${BOOKING_DEFAULTS.cancelDays} дней до старта; позже — перенесём её на другую дату или курс.`

/**
 * Бронь за одно место; null — брони нет (нет цены или цена не больше брони).
 * @param {number | null} price цена за слушателя
 * @param {{ threshold: number, high: number, low: number }} [settings]
 */
export function bookingFee(price, settings = BOOKING_DEFAULTS) {
  if (!price) return null
  const fee = price >= settings.threshold ? settings.high : settings.low
  return fee < price ? fee : null
}

/**
 * Сколько платить по строке сейчас (или после подтверждения) и сколько останется до старта.
 * @param {number | null} price
 * @param {number} seats
 * @param {PayMode} mode
 */
export function linePayment(price, seats, mode) {
  if (!price) return { due: 0, rest: 0 }
  const full = price * seats
  const fee = mode === 'booking' ? bookingFee(price) : null
  if (!fee) return { due: full, rest: 0 }
  return { due: fee * seats, rest: full - fee * seats }
}

/**
 * Итоги корзины: к оплате сразу, после подтверждения, остаток по броням до старта и сколько
 * курсов без оплаты (резерв, заявка).
 * @param {{ path: CartPath, price: number | null, seats: number, mode?: PayMode }[]} lines
 */
export function cartSums(lines) {
  let payNow = 0
  let afterConfirm = 0
  let rest = 0
  let waiting = 0
  for (const line of lines) {
    if (line.path !== 'pay' && line.path !== 'confirm') {
      waiting += 1
      continue
    }
    const sum = linePayment(line.price, line.seats, line.mode ?? 'full')
    if (line.path === 'pay') payNow += sum.due
    else afterConfirm += sum.due
    rest += sum.rest
  }
  return { payNow, afterConfirm, rest, total: payNow + afterConfirm + rest, waiting }
}
