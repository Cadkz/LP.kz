/**
 * Рекламный блок в тексте публикации (решение владельца 13.11.2026) — замена сниппетов старого
 * Битрикса. В поле «Текст» хранится отдельным куском разметки (без пустых строк внутри):
 *
 *   :::promo contacts          ← «contacts» — показать контакты компании (без него — не показывать)
 *   ### Заголовок
 *   Строка текста
 *   Ещё строка текста
 *   [Надпись кнопки](/catalog/… или https://…)
 *   :::
 *
 * Заголовок, текст и кнопка необязательны по отдельности, но пустой блок не сохраняется.
 * Сайт показывает его плашкой (`ArticlePromo`), редактор — блоком, который правится в окошке.
 */

/** Контакты в рекламном блоке — в редакторе для примера; сайт берёт их из «Контакты и подвал». */
export const PROMO_CONTACTS = {
  phones: [
    { label: '8 (7172) 57-11-00', tel: '+77172571100' },
    { label: '8 (701) 924-78-80', tel: '+77019247880' },
  ],
  whatsapp: { label: '8 (701) 924-78-80', href: 'https://wa.me/77019247880' },
  email: '',
}

/** Строк текста не больше (в окошке — «1–2 строки», третья на случай длинной подписи). */
export const PROMO_TEXT_LINES = 3

const OPEN = /^:::promo(?:\s+(contacts))?$/
const CLOSE = ':::'
/** Кнопка — строка целиком «[надпись](адрес)», скобки в адресе — как в остальной разметке. */
const BUTTON = /^\[([^\]]+)\]\(((?:[^()\s]|\((?:[^()\s]|\([^()\s]*\))*\))+)\)$/

/**
 * @typedef {{ label: string, href: string }} PromoButton
 * @typedef {{ title: string, text: string[], button: PromoButton | null, contacts: boolean }} Promo
 */

/**
 * Кусок разметки (между пустыми строками) — рекламный блок?
 * @param {string} chunk
 */
export function isPromoChunk(chunk) {
  const lines = chunk.trim().split('\n')
  return lines.length >= 2 && OPEN.test(lines[0]?.trim() ?? '') && lines.at(-1)?.trim() === CLOSE
}

/**
 * Кусок разметки → поля блока; не рекламный блок — null.
 * @param {string} chunk
 * @returns {Promo | null}
 */
export function parsePromo(chunk) {
  if (!isPromoChunk(chunk)) return null
  const lines = chunk
    .trim()
    .split('\n')
    .map((line) => line.trim())
  const contacts = Boolean(OPEN.exec(lines[0] ?? '')?.[1])
  const inner = lines.slice(1, -1).filter(Boolean)
  let title = ''
  /** @type {PromoButton | null} */
  let button = null
  const last = BUTTON.exec(inner.at(-1) ?? '')
  if (last) {
    button = { label: last[1]?.trim() ?? '', href: last[2] ?? '' }
    inner.pop()
  }
  /** @type {string[]} */
  const text = []
  for (const line of inner) {
    if (!title && line.startsWith('### ')) title = line.slice(4).trim()
    else text.push(line)
  }
  return { title, text, button, contacts }
}

/** Строка, случайно похожая на служебную разметку, становится обычным текстом. */
function plainLine(text) {
  return String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:#+|:::+|>|-)\s*/, '')
    .replace(/^!\[/, '[')
}

/** Адрес для разметки: пробелы и скобки кодируются, как у ссылок в тексте. */
function markupHref(href) {
  return String(href ?? '')
    .trim()
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29')
    .replace(/\s/g, '%20')
}

/**
 * Поля блока → кусок разметки; пустой блок — пустая строка.
 * @param {{ title?: string, text?: string | string[], button?: PromoButton | null, contacts?: boolean }} promo
 */
export function promoMarkup({ title = '', text = [], button = null, contacts = false }) {
  const head = plainLine(title)
  const lines = (Array.isArray(text) ? text : String(text).split('\n'))
    .map(plainLine)
    .filter(Boolean)
    .slice(0, PROMO_TEXT_LINES)
  const label = plainLine(button?.label).replace(/[[\]]/g, '')
  const href = markupHref(button?.href)
  const action = label && href ? `[${label}](${href})` : ''
  if (!head && !lines.length && !action) return ''
  return [
    contacts ? ':::promo contacts' : ':::promo',
    ...(head ? [`### ${head}`] : []),
    ...lines,
    ...(action ? [action] : []),
    CLOSE,
  ].join('\n')
}

/**
 * Адрес кнопки, который можно поставить: свой путь или http(s). Ссылка на свой сайт
 * (https://l-p.kz/…) — путём, чтобы не открывалась в новой вкладке и учитывала язык.
 * @param {string} value
 */
export function promoHref(value) {
  const href = String(value ?? '').trim()
  if (href.startsWith('/') && !href.startsWith('//')) return href
  try {
    const url = new URL(href)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
    if (/^(www\.)?l-p\.kz$/i.test(url.hostname))
      return `${url.pathname}${url.search}${url.hash}` || '/'
    return url.toString()
  } catch {
    return null
  }
}
