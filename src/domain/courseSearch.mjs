// @ts-check
// Поиск по названию в каталоге: без базы и без скриптов в браузере. Проверяет
// tests/courseSearch.test.mjs.

/** Длиннее строку поиска не читаем — защита от мусора в адресе. */
export const SEARCH_MAX = 80

/**
 * Строка для сравнения: нижний регистр, «ё» как «е», знаки препинания и тире — пробелы.
 * @param {string} text
 */
export function normalizeSearch(text) {
  return text
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

/**
 * Что ввёл человек — в виде для адреса и поля: обрезано и без лишних пробелов; пусто — undefined.
 * @param {unknown} value
 * @returns {string | undefined}
 */
export function readSearch(value) {
  if (typeof value !== 'string') return undefined
  const text = value.replace(/\s+/g, ' ').trim().slice(0, SEARCH_MAX)
  return normalizeSearch(text) ? text : undefined
}

/** Программы, которые часто пишут русскими буквами: «ревит» → revit. */
const ALIASES = /** @type {const} */ ([
  ['ревит', 'revit'],
  ['автокад', 'autocad'],
  ['цивил', 'civil'],
  ['сивил', 'civil'],
  ['навис', 'navisworks'],
  ['архикад', 'archicad'],
  ['нанокад', 'nanocad'],
  ['скад', 'scad'],
  ['лира', 'lira'],
  ['инвентор', 'inventor'],
  ['текла', 'tekla'],
  ['компас', 'компас'],
])

/** Русские окончания: «сметы» → «смет», «бухгалтерии» → «бухгалтери» (аудит 14.12.2026). */
const ENDING =
  /(ами|ями|ого|его|ому|ему|ыми|ими|ах|ях|ам|ям|ов|ев|ой|ей|ий|ый|ая|яя|ое|ее|ые|ие|ую|юю|ом|ем|а|я|ы|и|у|ю|е|о|ь|й)$/

/**
 * Основа русского слова без окончания; основа не короче 4 букв, иначе слово как есть.
 * @param {string} word
 */
export function stemWord(word) {
  if (!/^[а-я]+$/.test(word)) return word
  const stem = word.replace(ENDING, '')
  return stem.length >= 4 ? stem : word
}

/**
 * Варианты слова: само слово, его основа («сметы» → «смет») и, если это начало русского
 * названия программы, её латинское имя.
 * @param {string} word
 */
function variants(word) {
  const latin = ALIASES.filter(
    ([ru]) => word.length >= 3 && (ru.startsWith(word) || word.startsWith(ru)),
  )
  const stem = stemWord(word)
  return [word, ...(stem === word ? [] : [stem]), ...latin.map(([, en]) => en)]
}

/**
 * Подходит ли курс: каждое слово запроса есть (целиком или частью) в названии курса или его
 * программ. Порядок слов не важен.
 * @param {string} query
 * @param {string[]} names название курса и названия программ
 */
export function matchesSearch(query, names) {
  const words = normalizeSearch(query).split(' ').filter(Boolean)
  if (!words.length) return true
  const haystack = normalizeSearch(names.join(' '))
  return words.every((word) => variants(word).some((variant) => haystack.includes(variant)))
}

/**
 * Запрос как написан и он же с латинскими именами программ вместо русских («ревит 3д» →
 * «revit 3д»): для порядка в поиске по сайту — что начинается с запроса, то выше.
 * @param {string} query
 * @returns {string[]}
 */
export function queryForms(query) {
  const words = normalizeSearch(query).split(' ').filter(Boolean)
  const latin = words
    .map((word) => {
      const names = variants(word).slice(1)
      return names.find((name) => /^[a-z]/.test(name)) ?? word
    })
    .join(' ')
  const plain = words.join(' ')
  return latin === plain ? [plain] : [plain, latin]
}
