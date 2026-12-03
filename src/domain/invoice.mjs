// @ts-check
// Счёт на оплату организации (этап 4): что напечатать в PDF. Реквизиты учебного центра — из админки
// («Реквизиты для счёта»), строки и сумма — из снимка заказа. Вёрстка — src/lib/invoicePdf.ts.

import { amountWords } from './amountWords.mjs'

/**
 * @typedef {object} Requisites
 * @property {string} name     Наименование: ТОО «Лайн-Практик»
 * @property {string} bin
 * @property {string} address  Юридический адрес
 * @property {string} bank
 * @property {string} iik      ИИК (IBAN)
 * @property {string} bik
 * @property {string} kbe
 * @property {string} knp      Код назначения платежа (может быть пустым)
 * @property {string} director Руководитель (подпись в счёте)
 * @property {'none' | '16'} vat  Плательщик НДС: «none» — без НДС, «16» — НДС 16 % в цене.
 * @property {string} note     Строка под суммой (условия), может быть пустой.
 */

/** Без этих реквизитов счёт не выдаём: банк покупателя не проведёт платёж. */
const REQUIRED = /** @type {const} */ ([
  ['name', 'наименование'],
  ['bin', 'БИН'],
  ['address', 'адрес'],
  ['bank', 'банк'],
  ['iik', 'ИИК'],
  ['bik', 'БИК'],
  ['kbe', 'Кбе'],
  ['director', 'руководитель'],
])

/**
 * Каких реквизитов не хватает для счёта (подписи для админки).
 * @param {Partial<Requisites>} requisites
 */
export function missingRequisites(requisites) {
  return REQUIRED.filter(([key]) => !String(requisites[key] ?? '').trim()).map(([, label]) => label)
}

const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
]

/**
 * «4 декабря 2026 г.» по времени Астаны.
 * @param {string} iso
 */
export function invoiceDate(iso) {
  const astana = new Date(new Date(iso).getTime() + 5 * 3_600_000)
  return `${astana.getUTCDate()} ${MONTHS[astana.getUTCMonth()]} ${astana.getUTCFullYear()} г.`
}

const group = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0, useGrouping: true })

/**
 * Тиыны → «120 000,00» (пробелы-разделители обычные: в PDF неразрывные пробелы шрифт может не знать).
 * @param {number} tiyn
 */
export function money(tiyn) {
  const tenge = group.format(Math.floor(tiyn / 100)).replace(/\s/g, ' ')
  return `${tenge},${String(tiyn % 100).padStart(2, '0')}`
}

/**
 * НДС внутри суммы, до тиына по правилам округления (половина — вверх).
 * @param {number} tiyn
 * @param {number} rate 16
 */
export function vatInside(tiyn, rate) {
  return Math.floor((tiyn * rate * 2 + (100 + rate)) / ((100 + rate) * 2))
}

/**
 * @typedef {object} InvoiceOrder
 * @property {string} number
 * @property {string} createdAt  ISO
 * @property {{ company: string, bin: string, address: string }} buyer
 * @property {string} course
 * @property {{ code: string | null, period: string, format: string, price: number }} launch
 * @property {number} seats
 * @property {number} total  тенге
 */

/**
 * Всё, что печатается в счёте.
 * @param {InvoiceOrder} order
 * @param {Requisites} requisites
 * @param {{ sample?: boolean }} [options] sample — тестовая копия: счёт с пометкой «ОБРАЗЕЦ»
 */
export function buildInvoice(order, requisites, options = {}) {
  const launch = [order.launch.code && `код ${order.launch.code}`, order.launch.period]
  const totalTiyn = order.total * 100
  const vat =
    requisites.vat === '16' ? `В том числе НДС 16 %: ${money(vatInside(totalTiyn, 16))}` : 'Без НДС'
  return {
    title: `Счёт на оплату № ${order.number} от ${invoiceDate(order.createdAt)}`,
    sample: Boolean(options.sample),
    bank: {
      beneficiary: `${requisites.name}, БИН ${requisites.bin}`,
      iik: requisites.iik,
      kbe: requisites.kbe,
      bank: requisites.bank,
      bik: requisites.bik,
      knp: requisites.knp,
    },
    supplier: `${requisites.name}, БИН ${requisites.bin}, ${requisites.address}`,
    buyer: `${order.buyer.company}, БИН ${order.buyer.bin}, ${order.buyer.address}`,
    contract: 'Договор публичной оферты (l-p.kz)',
    rows: [
      {
        index: 1,
        name: `Обучение по курсу «${order.course}» (${launch.filter(Boolean).join(', ')}, ${order.launch.format})`,
        quantity: order.seats,
        unit: 'чел.',
        price: money(order.launch.price * 100),
        amount: money(totalTiyn),
      },
    ],
    total: money(totalTiyn),
    vat,
    summary: `Всего наименований 1, на сумму ${money(totalTiyn)} KZT`,
    words: `Всего к оплате: ${amountWords(totalTiyn)}`,
    note: requisites.note,
    director: requisites.director,
  }
}

/** @typedef {ReturnType<typeof buildInvoice>} InvoiceModel */
