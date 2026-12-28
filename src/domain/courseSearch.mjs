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

/**
 * Программы, которые пишут русскими буквами и сокращают: «ревит» → revit, «бим» → bim, «солид» →
 * solidworks (аудит 28.12.2026, № 27).
 */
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
  ['бим', 'bim'],
  ['макс', 'max'],
  ['солид', 'solidworks'],
  ['солидворкс', 'solidworks'],
  ['робот', 'robot'],
  ['фьюжн', 'fusion'],
  ['фьюжен', 'fusion'],
  ['динамо', 'dynamo'],
  ['геоникс', 'geonics'],
  ['магикад', 'magicad'],
  ['мапинфо', 'mapinfo'],
  ['артек', 'artec'],
  ['анреал', 'unreal'],
])

/** Разговорное и слитное написание — до деления на слова. «Овик» — раздел ОВ и ВК, «1c» — латинская c. */
const SPELLING = /** @type {[RegExp, string][]} */ ([
  [/генеральн\p{L}* план\p{L}*/gu, 'генплан'],
  [/(?<!\p{L})овик\p{L}{0,2}(?!\p{L})/gu, 'ов вк'],
  [/(?<!\p{L})овивк(?!\p{L})/gu, 'ов вк'],
  [/(?<!\p{L})3 ?(?:ds?|д) ?(max|макс)/gu, '3ds $1'],
  [/(?<![\p{L}\p{N}])3 ?д(?!\p{L})/gu, '3d'],
  [/(?<![\p{L}\p{N}])1 ?[cс](?![\p{L}\p{N}])/gu, '1с'],
  [/(?<!\p{L})(лир\p{L}|lira) (?:сапр|софт)(?!\p{L})/gu, '$1'],
  [/(?<!\p{L})(?:в ?рей|vray)(?!\p{L})/gu, 'v ray'],
])

/** @param {string} text нормализованная строка */
const respell = (text) => SPELLING.reduce((value, [match, to]) => value.replace(match, to), text)

/** Строка для сравнения вместе с разговорным написанием. @param {string} text */
export const searchText = (text) => respell(normalizeSearch(text))

/**
 * Одно и то же дело разными словами (№ 28): «архитектура», «архитектору», Architecture. Слово запроса,
 * которое так начинается, находит любое из написаний.
 */
const ROOTS = [
  ['архитект', 'architect'],
  ['конструк', 'structur'],
  ['электр'],
  ['бухгалт'],
  ['геодез'],
  ['геолог'],
  ['визуализ'],
  ['вентил'],
  ['отоп'],
  ['кондиц'],
  ['интерьер'],
  ['дорог', 'дорож'],
  ['автоматиз'],
  ['смет'],
  ['слаботоч'],
]

/** Служебные слова: «курсы по ревиту» — это «ревит». Остались только они — ищем как написано. */
const NOISE = new Set(['в', 'во', 'и', 'на', 'по', 'для', 'с', 'со', 'из', 'к', 'о', 'об', 'от'])
const LEARN = /^(?:курс|обучен|обучит|научит|изуч)/u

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

/** Падеж добавляет к названию программы две-три буквы: «ревитом», «автокаде». */
const ALIAS_TAIL = 3

/**
 * Варианты слова: само слово, его основа («сметы» → «смет»), общий корень («архитектура» →
 * «архитект») и, если это начало русского названия программы, её латинское имя.
 * @param {string} word
 */
function variants(word) {
  const latin = ALIASES.filter(
    ([ru]) =>
      word.length >= 3 &&
      (ru.startsWith(word) || (word.startsWith(ru) && word.length - ru.length <= ALIAS_TAIL)),
  )
  const stem = stemWord(word)
  const roots = ROOTS.find(([root]) => word.startsWith(root ?? '')) ?? []
  return [
    ...new Set([word, ...(stem === word ? [] : [stem]), ...latin.map(([, en]) => en), ...roots]),
  ]
}

/** Слова запроса, по которым ищем: без служебных и без «курс», «обучение». @param {string} query */
export function searchWords(query) {
  const words = searchText(query).split(' ').filter(Boolean)
  const useful = words.filter((word) => !NOISE.has(word) && !LEARN.test(word))
  return useful.length ? useful : words
}

/**
 * Есть ли слово в тексте. Одна-две буквы — только с начала слова: «ов» не должно находить «основы».
 * @param {string} haystack нормализованный текст с пробелами по краям
 * @param {string} variant
 */
const has = (haystack, variant) => haystack.includes(variant.length <= 2 ? ` ${variant}` : variant)

/** @param {string[]} names */
const textOf = (names) => ` ${searchText(names.join(' '))} `

/**
 * Подходит ли курс: каждое слово запроса есть (целиком или частью) в названии курса или его
 * программ. Порядок слов не важен.
 * @param {string} query
 * @param {string[]} names название курса и названия программ
 */
export function matchesSearch(query, names) {
  const words = searchWords(query)
  if (!words.length) return true
  const haystack = textOf(names)
  return words.every((word) => variants(word).some((variant) => has(haystack, variant)))
}

/**
 * Отличаются не больше чем на одну ошибку: лишняя, пропущенная или другая буква, две соседние местами.
 * @param {string} a
 * @param {string} b
 */
export function oneTypo(a, b) {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > 1) return false
  let start = 0
  while (start < a.length && a[start] === b[start]) start++
  let end = 0
  while (
    end < Math.min(a.length, b.length) - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++
  const left = a.slice(start, a.length - end)
  const right = b.slice(start, b.length - end)
  if (left.length <= 1 && right.length <= 1) return true
  return left.length === 2 && right.length === 2 && left[0] === right[1] && left[1] === right[0]
}

/** Короче — не исправляем: из трёх букв одной ошибкой получается что угодно. */
const TYPO_MIN = 4

/**
 * Исправить опечатки в запросе (аудит 28.12.2026, № 27): слово, которого нет ни в одном названии,
 * заменяем похожим из них (или русским именем программы). Слово, которое находится как есть, не
 * трогаем — точные запросы работают по-прежнему. Нечего исправлять — null.
 * @param {string} query
 * @param {string[]} texts все названия, по которым ищем
 * @returns {string | null}
 */
export function correctQuery(query, texts) {
  const words = searchWords(query)
  const haystack = textOf(texts)
  /** @type {Map<string, number>} слово → сколько раз встречается */
  const known = new Map()
  for (const word of haystack.split(' '))
    if (word.length >= TYPO_MIN) known.set(word, (known.get(word) ?? 0) + 1)
  // Русские имена программ — только тех, что есть на сайте; важнее обычных слов.
  for (const [ru, en] of ALIASES)
    if (ru.length >= TYPO_MIN && has(haystack, en)) known.set(ru, Number.MAX_SAFE_INTEGER)
  let changed = false
  const fixed = words.map((word) => {
    if (word.length < TYPO_MIN || /\d/.test(word)) return word
    if (variants(word).some((variant) => has(haystack, variant))) return word
    let best = { word: '', count: 0 }
    for (const [candidate, count] of known) {
      // В коротком слове первая буква должна совпасть: «лирв» — «лира», но не «кран» — «план».
      if (word.length === TYPO_MIN && candidate[0] !== word[0]) continue
      if (count > best.count && oneTypo(word, candidate)) best = { word: candidate, count }
    }
    if (!best.word) return word
    changed = true
    return best.word
  })
  return changed ? fixed.join(' ') : null
}

/**
 * Запрос как написан и он же с латинскими именами программ вместо русских («ревит 3д» →
 * «revit 3д»): для порядка в поиске по сайту — что начинается с запроса, то выше.
 * @param {string} query
 * @returns {string[]}
 */
export function queryForms(query) {
  const words = searchWords(query)
  const latin = words
    .map((word) => {
      const names = variants(word).slice(1)
      return names.find((name) => /^[a-z]/.test(name)) ?? word
    })
    .join(' ')
  const plain = words.join(' ')
  return latin === plain ? [plain] : [plain, latin]
}

/**
 * Уровень курса словами, которыми его ищут (№ 28): «с нуля», «для начинающих» находят все курсы с
 * такой меткой, а не один с «нуля» в названии.
 * @param {string | null} level
 */
export const levelWords = (level) =>
  level === 'start'
    ? ['с нуля', 'для начинающих', 'начинающий новичок новичков']
    : level === 'working'
      ? ['продвинутый']
      : []
