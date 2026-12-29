// @ts-check
// Новости на главной (аудит 28.12.2026, № 31): приглашение на старт, который уже прошёл, с главной уходит
// само, в разделе «Новости» остаётся. Старт узнаём по датам в тексте новости: дата позже дня публикации —
// это приглашение («7 декабря — Revit MEP»), раньше или в тот же день — рассказ о том, что было («13 октября
// центру исполнилось 20 лет»), его не прячем. Не угадали — в новости есть «Показывать на главной по».
// Чистые функции — проверяет tests/newsDates.test.mjs.

const MONTHS =
  'январ|феврал|март|апрел|ма[йя](?!\\p{L})|июн|июл|август|сентябр|октябр|ноябр|декабр'.split('|')

/** «7 декабря», «23–28 ноября», «с 13 по 24 июля», «8 и 9 сентября 2026», «11-го января». */
const WORDS = new RegExp(
  `(?<![\\d.,])(\\d{1,2})(?:-?(?:го|ое|е))?(?:\\s*(?:[–—-]|по|и|,)\\s*\\d{1,2})?\\s+(${MONTHS.join('|')})\\p{L}*(?:\\s+(\\d{4}))?`,
  'giu',
)
/** «07.12.2026». */
const DIGITS = /(?<![\d.])(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/g

const two = (/** @type {number} */ n) => String(n).padStart(2, '0')

/** Настоящая дата или null: «31 февраля» и «45 мая» пропускаем. */
function realDay(
  /** @type {number} */ year,
  /** @type {number} */ month,
  /** @type {number} */ day,
) {
  const text = `${year}-${two(month)}-${two(day)}`
  const date = new Date(`${text}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text ? text : null
}

/**
 * Первый день, на который зовёт новость: самая ранняя дата в тексте после дня публикации. Без года —
 * ближайшая после публикации. Дат нет — null.
 * @param {string} text
 * @param {string} published ГГГГ-ММ-ДД
 */
export function firstStart(text, published) {
  const year = Number(published.slice(0, 4))
  /** @type {(string | null)[]} */
  const found = []
  for (const [, day, word, own] of text.matchAll(WORDS)) {
    const name = (word ?? '').toLowerCase()
    const month = MONTHS.findIndex((stem) => new RegExp(`^${stem}$`, 'u').test(name)) + 1
    const near = realDay(Number(own ?? year), month, Number(day))
    found.push(own || !near || near >= published ? near : realDay(year + 1, month, Number(day)))
  }
  for (const [, day, month, own] of text.matchAll(DIGITS))
    found.push(realDay(Number(own), Number(month), Number(day)))
  return (
    found
      .filter((day) => day !== null)
      .filter((day) => day > published)
      .sort()[0] ?? null
  )
}

/**
 * Показывать ли новость на главной сегодня. Срок из админки главнее; пусто — по первой дате в тексте.
 * @param {{ text: string, published: string, homeUntil: string | null }} news дни — ГГГГ-ММ-ДД
 * @param {string} today ГГГГ-ММ-ДД
 */
export function onHomePage({ text, published, homeUntil }, today) {
  const last = homeUntil ?? firstStart(text, published)
  return !last || last >= today
}
