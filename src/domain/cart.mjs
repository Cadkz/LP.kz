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
    label: 'Оплата сразу',
    note: 'Места есть — оплатите сейчас, и место за слушателем.',
  },
  confirm: {
    label: 'После подтверждения',
    note: 'Менеджер проверит места и пришлёт ссылку или счёт на оплату — обычно в течение рабочего дня.',
  },
  reserve: {
    label: 'Резерв',
    note: 'Запись ещё не открыта, платить не нужно. Напишем, когда откроется, и менеджер свяжется с вами.',
  },
  request: {
    label: 'Заявка без даты',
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
 * вверх до тенге.
 * @param {number} price
 * @param {number} seats
 * @param {InstallmentRule} rule
 */
export function installmentPlan(price, seats, rule) {
  const base = price * seats
  const tenths = Math.round(rule.markup * 10)
  const total = Math.ceil((base * (1000 + tenths)) / 1000)
  return {
    months: rule.months,
    total,
    monthly: Math.ceil(total / rule.months),
    markup: rule.markup,
  }
}

/**
 * Итоги корзины: к оплате сразу, после подтверждения, и сколько курсов без оплаты (резерв, заявка).
 * @param {{ path: CartPath, price: number | null, seats: number }[]} lines
 */
export function cartSums(lines) {
  let payNow = 0
  let afterConfirm = 0
  let waiting = 0
  for (const line of lines) {
    const sum = line.price ? line.price * line.seats : 0
    if (line.path === 'pay') payNow += sum
    else if (line.path === 'confirm') afterConfirm += sum
    else waiting += 1
  }
  return { payNow, afterConfirm, total: payNow + afterConfirm, waiting }
}
