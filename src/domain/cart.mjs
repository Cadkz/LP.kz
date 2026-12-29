// @ts-check
// Корзина (решения 07.12): несколько курсов в одном заказе, у каждого свой путь — оплатить сразу,
// с подтверждением менеджера, резерв, заявка без даты. Рассрочка Kaspi и бронь — по настройкам
// из админки («Заказы и заявки» → «Оплата: рассрочка и бронь»). Чистые функции без базы: одни и те
// же в браузере (показ) и на сервере (расчёт, который идёт в заказ). Цены берёт сервер из базы,
// браузер хранит и передаёт только адрес курса, ID запуска, места и «полностью / бронь».

import { ORDER_SEATS_MAX } from './order.mjs'

/** @typedef {'pay' | 'confirm' | 'reserve' | 'request'} CartPath */

export const CART_PATHS = /** @type {const} */ (['pay', 'confirm', 'reserve', 'request'])

/** Ключ корзины в браузере посетителя (localStorage). v1 — формат строк ниже. */
export const CART_STORAGE_KEY = 'lp.cart.v1'

/** Больше стольких курсов в одной корзине — это уже корпоративный заказ, пусть звонит менеджер. */
export const CART_MAX_LINES = 10

/**
 * Как путь курса видит покупатель: метка и что будет дальше. С 14.12 (аудит пути покупки) для
 * покупателя два вида — «оплата на сайте» и «без оплаты»; резерв и заявка различаются только
 * пояснением. «После звонка менеджера» — исключение для курсов, где в админке снята галочка.
 */
export const CART_PATH_TEXT = /** @type {const} */ ({
  pay: {
    label: 'Оплата на сайте',
    note: 'Место закрепим за вами сразу после оплаты.',
  },
  confirm: {
    label: 'Оплата после звонка менеджера',
    note: 'Менеджер уточнит места и пришлёт счёт или ссылку на оплату — обычно в течение рабочего дня.',
  },
  reserve: {
    label: 'Без оплаты',
    note: 'Запись откроется позже. Напишем, когда откроется, и менеджер позвонит. Платить сейчас не нужно.',
  },
  request: {
    label: 'Без оплаты',
    note: 'Дат пока нет. Менеджер подберёт ближайшую группу и позвонит. Платить сейчас не нужно.',
  },
})

/**
 * Что будет дальше с курсом, который оплачивают на сайте. «Места есть» — только если менеджер вписал
 * свободные места у группы: иначе сайт обещал бы то, чего не знает (аудит 28.12.2026, № 11).
 * @param {{ path: CartPath, seatsLeft: number | null }} line
 */
export const pathNote = ({ path, seatsLeft }) =>
  path === 'pay' && seatsLeft ? `Места есть. ${CART_PATH_TEXT.pay.note}` : CART_PATH_TEXT[path].note

/** Заявка на курс в записи: группу не подбирают, дат нет (аудит 25.12.2026, № 5). */
export const RECORDED_NOTE =
  'Это курс в записи, без группы и дат. Менеджер сообщит цену и условия доступа. Платить сейчас не нужно.'

/** Заявка вместо группы, которую заполнили или отменили; причина — перед этими словами (№ 19). */
export const CLOSED_NOTE = 'Менеджер подберёт другую группу и позвонит. Платить сейчас не нужно.'

/** @typedef {'reserve' | 'request' | 'recorded'} WaitingKind */

/**
 * Что будет дальше с курсом без оплаты — одними словами в корзине, после отправки и в письме
 * (аудит 28.12.2026, № 5): заявке без даты и записи раньше отвечали про «курс из резерва».
 * @type {Record<WaitingKind, string>}
 */
export const WAITING_NEXT = {
  reserve: 'Когда откроется запись, напишем вам на почту и менеджер позвонит.',
  request: 'Менеджер подберёт ближайшую группу и позвонит.',
  recorded: 'Менеджер позвонит и расскажет о цене и условиях доступа к записи.',
}

/**
 * Какие курсы заказа ждут без оплаты: резерв, заявка без даты, запись. Оплачиваемые не считаем.
 * @param {{ path: CartPath, recorded: boolean }[]} lines
 * @returns {WaitingKind[]}
 */
export function waitingKinds(lines) {
  const kinds = lines.flatMap((line) => {
    if (isPaidPath(line.path)) return []
    if (line.path === 'reserve') return [/** @type {const} */ ('reserve')]
    return [line.recorded ? /** @type {const} */ ('recorded') : /** @type {const} */ ('request')]
  })
  return [...new Set(kinds)]
}

/** Одной строкой: «Менеджер подберёт…». @param {WaitingKind[]} kinds */
export const waitingText = (kinds) => kinds.map((kind) => WAITING_NEXT[kind]).join(' ')

/** С пяти человек — своя группа: программа и даты под компанию (страница «Компаниям»). */
export const OWN_GROUP_FROM = 5

/**
 * Почему «+» больше не нажимается (аудит 28.12.2026, № 8).
 * @param {{ seatsLeft: number | null, seatsMax: number, launchId: number | null }} line
 */
export function seatsLimitText({ seatsLeft, seatsMax, launchId }) {
  if (launchId && seatsLeft && seatsMax === seatsLeft)
    return `Свободных мест в этой группе — ${seatsMax}.`
  return launchId && seatsMax < ORDER_SEATS_MAX
    ? `Мест в этой группе — не больше ${seatsMax}.`
    : `В одном заказе — не больше ${seatsMax} мест.`
}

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

/** @param {CartPath} path */
export const isPaidPath = (path) => path === 'pay' || path === 'confirm'

/** @typedef {'full' | 'booking'} PayMode */

/**
 * Можно ли платить бронью (аудит 14.12): организации платят по счёту целиком, а рассрочка Kaspi
 * сама делит сумму на месяцы — бронь к ней не добавляем. Одно правило для браузера и сервера.
 * @param {'person' | 'company'} buyerType
 * @param {string} method способ оплаты заказа
 */
export const bookingAllowed = (buyerType, method) =>
  buyerType !== 'company' && method !== 'kaspi-credit'

/**
 * Строка корзины в браузере: какой курс, какой запуск (null — заявка без даты), сколько мест,
 * полностью или бронь. Цены здесь нет — её каждый раз считает сервер.
 * @typedef {{ course: string, launch: number | null, seats: number, mode: PayMode }} CartEntry
 */

const SLUG = /^[a-z0-9][a-z0-9-]{0,119}$/

/**
 * Один ключ на строку: курс + запуск.
 * @param {{ course: string, launch: number | null }} entry
 */
export const cartKey = (entry) => `${entry.course}:${entry.launch ?? 0}`

/**
 * Строка из браузера → проверенная строка или null (мусор и старые форматы просто отбрасываются).
 * @param {unknown} raw
 * @returns {CartEntry | null}
 */
export function readCartEntry(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const input = /** @type {Record<string, unknown>} */ (raw)
  const course = typeof input.course === 'string' ? input.course : ''
  if (!SLUG.test(course)) return null
  const launch = input.launch == null || input.launch === 0 ? null : Number(input.launch)
  if (launch !== null && (!Number.isSafeInteger(launch) || launch <= 0)) return null
  const seats = Number(input.seats ?? 1)
  if (!Number.isInteger(seats) || seats < 1 || seats > ORDER_SEATS_MAX) return null
  const mode = input.mode === 'booking' ? 'booking' : 'full'
  return { course, launch, seats, mode }
}

/**
 * Корзина из браузера: только верные строки, без повторов (повтор — последняя версия), не больше
 * CART_MAX_LINES.
 * @param {unknown} input
 * @returns {CartEntry[]}
 */
export function normalizeCart(input) {
  if (!Array.isArray(input)) return []
  /** @type {Map<string, CartEntry>} */
  const merged = new Map()
  for (const raw of input) {
    const entry = readCartEntry(raw)
    if (!entry) continue
    merged.delete(cartKey(entry))
    merged.set(cartKey(entry), entry)
  }
  return [...merged.values()].slice(-CART_MAX_LINES)
}

/**
 * Настройки рассрочки Kaspi по умолчанию (владелец, 07.12): от 150 000 ₸ за слушателя,
 * 12 месяцев, наценка 15,5 %, без наценки — Revit и Civil 3D. Меняются в админке. С 08.12 наценка
 * входит в цену курса для всех (coursePrice), без рассрочки — бонусами. С 08.12 (день, 5) — на всех
 * курсах: порога 150 000 ₸ и исключений Revit / Civil 3D больше нет.
 */
export const INSTALLMENT_DEFAULTS = Object.freeze({
  enabled: true,
  minPrice: 0,
  months: 12,
  markup: 15.5,
  noMarkup: Object.freeze([]),
})

/**
 * @typedef {{ enabled?: boolean, minPrice: number, months: number, markup: number, noMarkup: readonly string[] }} InstallmentSettings
 * @typedef {{ months: number, markup: number }} InstallmentRule
 */

/**
 * Правило рассрочки для курса: null — рассрочки нет (выключена в настройках или у курса, цена за
 * слушателя ниже порога). Наценки нет, если в названиях программ курса есть слово из списка
 * «без наценки». Срок курса (акция) важнее общего.
 * @param {number | null} price цена за слушателя
 * @param {string[]} names названия курса и его программ
 * @param {InstallmentSettings} settings
 * @param {number | null} [monthsOverride] свой срок курса
 * @param {boolean} [off] у курса стоит «Без рассрочки»
 * @returns {InstallmentRule | null}
 */
export function installmentRule(price, names, settings, monthsOverride = null, off = false) {
  if (settings.enabled === false || off) return null
  if (!price || price < settings.minPrice) return null
  const months = monthsOverride && monthsOverride >= 2 ? monthsOverride : settings.months
  if (!months || months < 2) return null
  const lower = names.map((name) => name.toLowerCase())
  const free = settings.noMarkup.some(
    (word) => word.trim() && lower.some((name) => name.includes(word.trim().toLowerCase())),
  )
  return { months, markup: free ? 0 : settings.markup }
}

/**
 * Цена курса (владелец, 08.12): наценка рассрочки входит в цену для всех — одна цена при любом
 * способе оплаты (правила Kaspi Pay не разрешают разные цены). Кто платит без рассрочки, получает
 * разницу бонусами на следующие курсы: «от» на странице курса — цена без наценки. Наценка — в
 * десятых долях процента целыми числами, вверх до тенге. Нет рассрочки или наценки — бонусов нет.
 * @param {number} base цена за слушателя из расписания (без наценки)
 * @param {InstallmentRule | null} rule
 * @returns {{ price: number, base: number, bonus: number }}
 */
export function coursePrice(base, rule) {
  if (!rule || !rule.markup) return { price: base, base, bonus: 0 }
  const tenths = Math.round(rule.markup * 10)
  const price = Math.ceil((base * (1000 + tenths)) / 1000)
  return { price, base, bonus: price - base }
}

/**
 * Сумма и платёж в месяц по рассрочке: наценка уже в цене (coursePrice), поэтому в рассрочку идёт
 * цена × места; paid — уже оплачено бронью: в рассрочку идёт остаток. В месяц — вверх до тенге.
 * @param {number} price цена за слушателя (с наценкой)
 * @param {number} seats
 * @param {InstallmentRule} rule
 * @param {number} [paid]
 */
export function installmentPlan(price, seats, rule, paid = 0) {
  const total = price * seats - paid
  return { months: rule.months, total, monthly: Math.ceil(total / rule.months) }
}

/**
 * Организация (решение владельца 08.12, день 5): рассрочки и бонусов у юрлиц нет — вместо бонусов
 * скидка на ту же сумму, платит цену без наценки. discount — скидка за место (для показа).
 * @template {{ price: number | null, bonus: number }} L
 * @param {L} line
 * @param {'person' | 'company'} buyerType
 * @returns {L & { discount: number }}
 */
export function forBuyer(line, buyerType) {
  if (buyerType !== 'company' || !line.bonus || line.price === null) return { ...line, discount: 0 }
  return { ...line, price: line.price - line.bonus, bonus: 0, discount: line.bonus }
}

/**
 * Бонусы по строке: только если по ней платят не в рассрочку (при рассрочке Kaspi — у курсов, где
 * она есть, бонусов нет). Бонус за место × места.
 * @param {{ path: CartPath, bonus: number, installment: InstallmentRule | null }} line
 * @param {number} seats
 * @param {string} method способ оплаты заказа
 */
export function lineBonus(line, seats, method) {
  if (!isPaidPath(line.path) || !line.bonus) return 0
  if (method === 'kaspi-credit' && line.installment) return 0
  return line.bonus * seats
}

/**
 * Бронь места (владелец, 08.12): 20 000 ₸ за место у всех курсов. Остаток — до начала курса.
 * Поля «дорогие / остальные» в админке остались на случай, если суммы снова разойдутся.
 */
export const BOOKING_DEFAULTS = Object.freeze({
  enabled: true,
  threshold: 150_000,
  high: 20_000,
  low: 20_000,
  /** Бронь возвращаем, если клиент отменил не позже стольких дней до старта (владелец, 08.12). */
  cancelDays: 5,
})

/** @typedef {{ enabled?: boolean, threshold: number, high: number, low: number, cancelDays: number }} BookingSettings */

/**
 * Условия брони (владелец, 08.12; с 28.12 поздно отменившему — и возврат за вычетом расходов, ст. 686
 * ГК РК) — при выборе брони в корзине. Коротко —
 * bookingShort.
 * @param {number} cancelDays
 * @param {boolean} [refundable] до старта ещё не меньше cancelDays дней
 */
export const bookingTerms = (cancelDays, refundable = true) =>
  refundable
    ? `Бронь входит в стоимость курса — потом доплачиваете только остаток до старта. Передумали — вернём бронь, если отмените не позже чем за ${cancelDays} ${dayWord(cancelDays)} до старта; позже — перенесём на ближайший такой же курс. Если перенос не подойдёт, вернём деньги за вычетом наших расходов. Если курс отменим мы или группа не наберётся — вернём всё или перенесём, как вам удобнее.`
    : `Бронь входит в стоимость курса — потом доплачиваете только остаток до старта. До старта меньше ${lessThan(cancelDays)}: если передумаете, перенесём бронь на ближайший такой же курс. Если перенос не подойдёт, вернём деньги за вычетом наших расходов. Если курс отменим мы или группа не наберётся — вернём всё или перенесём, как вам удобнее.`

/**
 * Одна строка про бронь: итог корзины и PDF программы (в карточке курса с 15.12.2026 её нет).
 * @param {number} cancelDays
 * @param {boolean} [refundable] до старта ещё не меньше cancelDays дней
 */
export const bookingShort = (cancelDays, refundable = true) =>
  refundable
    ? `Вернём бронь при отмене за ${cancelDays} ${dayWord(cancelDays)} до старта`
    : `До старта меньше ${lessThan(cancelDays)}: передумаете — перенесём бронь на ближайший такой же курс или вернём за вычетом расходов`

/**
 * Можно ли ещё вернуть бронь деньгами, если передумать: до старта не меньше cancelDays дней
 * (аудит 15.12.2026 — за день до старта не обещаем возврат).
 * @param {string} start ГГГГ-ММ-ДД
 * @param {string} today ГГГГ-ММ-ДД
 * @param {number} cancelDays
 */
export const bookingRefundable = (start, today, cancelDays) =>
  (Date.parse(start) - Date.parse(today)) / 86_400_000 >= cancelDays

/** «меньше 5 дней», «меньше 1 дня». @param {number} n */
const lessThan = (n) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'дня' : 'дней'}`

/** @param {number} n */
function dayWord(n) {
  const last = n % 10
  const tens = n % 100
  if (last === 1 && tens !== 11) return 'день'
  if (last >= 2 && last <= 4 && (tens < 12 || tens > 14)) return 'дня'
  return 'дней'
}

/**
 * Бронь за одно место; null — брони нет (выключена, нет цены или цена не больше брони).
 * @param {number | null} price цена за слушателя
 * @param {BookingSettings} [settings]
 */
export function bookingFee(price, settings = BOOKING_DEFAULTS) {
  if (!price || settings.enabled === false) return null
  const fee = price >= settings.threshold ? settings.high : settings.low
  return fee > 0 && fee < price ? fee : null
}

/**
 * Сколько платить по строке сейчас (или после подтверждения) и сколько останется до старта, если
 * бронь за место уже известна (fee; null — полная оплата).
 * @param {number | null} price
 * @param {number} seats
 * @param {number | null} fee
 */
export function splitDue(price, seats, fee) {
  if (!price) return { due: 0, rest: 0 }
  const full = price * seats
  if (!fee) return { due: full, rest: 0 }
  return { due: fee * seats, rest: full - fee * seats }
}

/**
 * То же по настройкам брони.
 * @param {number | null} price
 * @param {number} seats
 * @param {PayMode} mode
 * @param {BookingSettings} [settings]
 */
export function linePayment(price, seats, mode, settings = BOOKING_DEFAULTS) {
  return splitDue(price, seats, mode === 'booking' ? bookingFee(price, settings) : null)
}

/**
 * Итоги корзины: к оплате сразу, после подтверждения, остаток по броням до старта, всего по
 * оплачиваемым курсам и сколько курсов без оплаты (резерв, заявка). У строки может быть уже
 * посчитанная сервером бронь за место (`fee`) — тогда настройки не нужны (браузер).
 * @param {{ path: CartPath, price: number | null, seats: number, mode?: PayMode, fee?: number | null }[]} lines
 * @param {BookingSettings} [settings]
 */
export function cartSums(lines, settings = BOOKING_DEFAULTS) {
  let payNow = 0
  let afterConfirm = 0
  let rest = 0
  let waiting = 0
  for (const line of lines) {
    if (!isPaidPath(line.path)) {
      waiting += 1
      continue
    }
    const booking = line.mode === 'booking'
    const fee = !booking
      ? null
      : line.fee !== undefined
        ? line.fee
        : bookingFee(line.price, settings)
    const sum = splitDue(line.price, line.seats, fee)
    if (line.path === 'pay') payNow += sum.due
    else afterConfirm += sum.due
    rest += sum.rest
  }
  return { payNow, afterConfirm, rest, total: payNow + afterConfirm + rest, waiting }
}
