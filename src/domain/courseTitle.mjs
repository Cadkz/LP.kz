// @ts-check
// Короткое название курса для карточек (дизайн-аудит 07.12.2026): без приставки «Онлайн курс «…»».
// Чистая функция — проверяет tests/courseTitle.test.mjs.

/** Приставка в начале: «Онлайн курс», «Полный онлайн курс», «Онлайн экспресс-курс от разработчика в записи», «Спецкурс»… */
const PREFIX =
  /^(?:(?:полный|очный|специальный)\s+)?(?:онлайн[\s-]+)?(?:экспресс-)?(?:курс|спецкурс)(?:\s+от\s+разработчика)?(?:\s+в\s+записи)?(?=[\s«"“]|$)\s*/iu

/** Закрывающая » для открывающей « в начале строки (с учётом вложенных кавычек) или -1. */
function closingGuillemet(/** @type {string} */ text) {
  let depth = 0
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '«') depth++
    else if (text[i] === '»' && --depth === 0) return i
  }
  return -1
}

/** Снять кавычки, в которые взято название после приставки. */
function unquote(/** @type {string} */ text) {
  if (text.startsWith('«')) {
    const end = closingGuillemet(text)
    return end < 0 ? text.slice(1) : text.slice(1, end) + text.slice(end + 1)
  }
  if (text.startsWith('"') || text.startsWith('“')) {
    const rest = text.slice(1)
    const quotes = rest.match(/["”]/g)?.length ?? 0
    // Нечётное число — последняя кавычка закрывает название; чётное — это кавычки внутри («Модуль "СПДС"»).
    if (quotes % 2 === 1) {
      const last = Math.max(rest.lastIndexOf('"'), rest.lastIndexOf('”'))
      return rest.slice(0, last) + rest.slice(last + 1)
    }
    return rest
  }
  return text
}

/**
 * Короткое название: своё из админки, иначе название без приставки «Онлайн курс» и внешних кавычек.
 * «Онлайн курс «AutoCAD. Основы работы»» → «AutoCAD. Основы работы».
 * @param {string} title
 * @param {string | null | undefined} [own] поле курса «Короткое название»
 */
export function shortCourseTitle(title, own) {
  const custom = own?.trim()
  if (custom) return custom
  const full = title.replace(/\s+/g, ' ').trim()
  const rest = full.replace(PREFIX, '')
  if (rest === full || !rest) return full
  const short = unquote(rest)
    .replace(/\s+([.,:;)])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
  if (!short) return full
  return short[0].toLocaleUpperCase('ru') + short.slice(1)
}
