// @ts-check
// Обложки курсов: 17 картинок направлений (public/images/covers, широкая полоса 5 : 2 на фоне
// --color-ink). Какая обложка у курса: своя из админки → по названию курса → у программы (ПО) →
// у темы → «1» (Revit, архитектура). Чистые функции без базы — их же используют миграция и тесты.

export const COVERS = /** @type {const} */ ([
  { value: 'c1', label: '1 — Revit, архитектура' },
  { value: 'c2', label: '2 — ОВ, ВК и пожаротушение' },
  { value: 'c3', label: '3 — ЭОМ, электрика' },
  { value: 'c4', label: '4 — ЖБ, ЛИРА, SCAD, Eurocode 2' },
  { value: 'c5', label: '5 — Металл, Tekla, Eurocode 3' },
  { value: 'c6', label: '6 — Civil 3D, дороги' },
  { value: 'c7', label: '7 — Геодезия, GNSS' },
  { value: 'c8', label: '8 — AutoCAD, nanoCAD' },
  { value: 'c9', label: '9 — 3ds Max, визуализация' },
  { value: 'c10', label: '10 — Машиностроение (SolidWorks, Fusion)' },
  { value: 'c11', label: '11 — Сканирование, Geomagic' },
  { value: 'c12a', label: '12а — ПТО, ПОС' },
  { value: 'c12b', label: '12б — Сметы АВС-KZ' },
  { value: 'c13', label: '13 — Dynamo' },
  { value: 'c14', label: '14 — BIM-координация, совместная работа' },
  { value: 'c15', label: '15 — 1С: Бухгалтерия' },
  { value: 'c16', label: '16 — 1С: Управление торговлей' },
])

/** @typedef {typeof COVERS[number]['value']} CoverKey */

export const DEFAULT_COVER = /** @type {CoverKey} */ ('c1')

const KEYS = new Set(COVERS.map((cover) => cover.value))

/**
 * @param {unknown} value
 * @returns {value is CoverKey}
 */
export function isCover(value) {
  return typeof value === 'string' && KEYS.has(/** @type {CoverKey} */ (value))
}

/** Адрес картинки обложки: c12a → /images/covers/12a.webp. */
export function coverSrc(/** @type {CoverKey} */ key) {
  return `/images/covers/${key.slice(1)}.webp`
}

/** Начало слова: перед ним не буква (кириллица и латиница). */
const word = (/** @type {string} */ source) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})`, 'iu')

/**
 * Слова в названии → обложка. Сверху — узкие направления, ниже — общие программы: «Civil 3D.
 * Геодезия» — геодезия, «Revit ОВ и ВК» — ОВ/ВК, «Revit. Архитектура» — Revit.
 * @type {[RegExp, CoverKey][]}
 */
const RULES = [
  [word('управлени[ея] торговл|1с:?\\s*ут(?![\\p{L}])'), 'c16'],
  [word('1с|1c|бухгалтер'), 'c15'],
  [word('смет|авс'), 'c12b'],
  [
    word('пто(?![\\p{L}])|пос(?![\\p{L}])|ппр(?![\\p{L}])|исполнительн|производственно-техническ'),
    'c12a',
  ],
  [word('dynamo'), 'c13'],
  [word('bim[-\\s]?(?:координ|менеджер)|координац|совместн|navisworks'), 'c14'],
  [word('геодез|gnss|тахеометр|топограф'), 'c7'],
  [
    word(
      'ов(?:\\s*и\\s*|\\s*,\\s*|\\s*/\\s*)вк|овик|вк(?![\\p{L}])|отоплен|вентиляц|водоснаб|канализац|пожаротуш|сантехн',
    ),
    'c2',
  ],
  [word('эом(?![\\p{L}])|электр'), 'c3'],
  [word('металл|tekla|eurocode\\s*3|еврокод\\s*3|стальн'), 'c5'],
  [word('жб(?![\\p{L}])|железобет|eurocode\\s*2|еврокод\\s*2|lira|лира|scad|скад|расч[её]т'), 'c4'],
  [word('geomagic|сканир|скан(?![\\p{L}])|реверс|artec'), 'c11'],
  [word('solidworks|fusion|inventor|машиностро|компас'), 'c10'],
  [word('civil'), 'c6'],
  [word('3ds|3d\\s*max|визуализ|интерьер'), 'c9'],
  [word('autocad|автокад|nanocad|нанокад|графика'), 'c8'],
  [word('revit|ревит|архитект|bim'), 'c1'],
]

/**
 * Обложка по названию курса, программы или темы; нет подходящих слов — null.
 * @param {string | null | undefined} title
 * @returns {CoverKey | null}
 */
export function guessCover(title) {
  const text = (title ?? '').replace(/ё/giu, 'е')
  if (!text.trim()) return null
  for (const [rule, key] of RULES) if (rule.test(text)) return key
  return null
}

/**
 * Обложка курса: своя → по названию → первая из программ → первая из тем → «1».
 * @param {{ cover?: unknown, title?: string | null, software?: unknown[], topics?: unknown[] }} course
 * @returns {CoverKey}
 */
export function pickCover({ cover, title, software = [], topics = [] }) {
  if (isCover(cover)) return cover
  const byTitle = guessCover(title)
  if (byTitle) return byTitle
  return software.find(isCover) ?? topics.find(isCover) ?? DEFAULT_COVER
}
