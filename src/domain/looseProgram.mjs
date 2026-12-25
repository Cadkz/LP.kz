// @ts-check
// Программа из сплошного текста (замечание владельца 25.12.2026: «всё одной простынёй»). У 20 курсов
// старого сайта разделы программы набраны обычной строкой, а не заголовком, поэтому splitProgram их
// не видел и страница показывала текст целиком. Правила сверены с этими курсами 25.12.2026:
// - раздел — короткая строка сразу над списком («Поверхности» → «- Границы»);
// - начало — строка «Программа курса», «Содержание курса»; её нет — первый раздел;
// - строки с двоеточием — разделы, только если строк без него меньше двух, иначе это подписи внутри;
// - требования к слушателям и «кому подойдёт» посреди программы возвращаются в «Подробнее о курсе»;
// - разделов нет, но есть список тем — он и есть программа;
// - картинки в конце — примеры, отдельным блоком после программы.

const LIST = /^\s*(?:[-*•✓·]\s*|\d+[.)]\s+)/u
const IMAGE = /^\s*!\[/
const HEADING = /^#{2,4}\s+/
const START =
  /^(?:программа(?: курса| обучения| семинара)?|(?:краткое )?содержание курса|план курса|будут рассмотрены следующие задачи)[:.]?$/iu
/** Не про темы курса: кому подойдёт, что нужно знать, что получите. */
const ABOUT =
  /^(?:требования|для кого|кому|категори|состав слушателей|курсы? (?:подойд|подход|предназнач|будет полезен)|чему|что вы|вы (?:науч|получ)|слушатели|обучившись|данный курс|условия)/iu
const CHAPTER = /^(?:глава|раздел|модуль|часть)\s+\d+[.:]\s*/iu
const NUMBER = /^\d+[.)]\s+/
const TITLE_MAX = 110
/** Меньше тем одним списком — это перечисление в тексте, а не программа. */
const TOPICS_MIN = 4
/** Пункт из нескольких фраз — раздел со своими темами («1. Основы. Создание проекта. Импорт.»). */
const PHRASES_MIN = 3

/** @typedef {import('./courseProgram.mjs').Module} Module */
/** @typedef {import('./courseProgram.mjs').Program} Program */
/** @typedef {{ kind: 'list' | 'image' | 'text', text: string }} Row */

const bare = (/** @type {string} */ line) => line.replace(HEADING, '').replace(/\*\*/g, '').trim()

/** @returns {Row} */
function toRow(/** @type {string} */ line) {
  if (IMAGE.test(line)) return { kind: 'image', text: line.trim() }
  if (!HEADING.test(line) && LIST.test(line))
    return { kind: 'list', text: line.replace(LIST, '').trim() }
  return { kind: 'text', text: bare(line) }
}

/** Строка похожа на название раздела: короткая и не предложение. */
const short = (/** @type {Row | undefined} */ row) =>
  row?.kind === 'text' &&
  row.text.length <= TITLE_MAX &&
  !/[;,]$/.test(row.text) &&
  (!/[.!?]$/.test(row.text) || row.text.length <= 60)

const title = (/** @type {string} */ text) =>
  text
    .replace(CHAPTER, '')
    .replace(NUMBER, '')
    .replace(/[.:]\s*$/u, '')
    .trim()

const colon = (/** @type {Row | undefined} */ row) => /:$/.test(row?.text ?? '')

/**
 * Что значит каждая строка программы.
 * @param {Row[]} rows
 */
function meaning(rows) {
  const lead = (/** @type {number} */ i) => short(rows[i]) && rows[i + 1]?.kind === 'list'
  // Строка над строкой раздела: «Создание оси дороги» → «Трассировка оси дороги:» → список.
  const above = (/** @type {number} */ i) => short(rows[i]) && !colon(rows[i]) && lead(i + 1)
  const plain = rows.filter((row, i) => (lead(i) || above(i)) && !colon(row)).length
  const heads = (/** @type {number} */ i) => lead(i) && (plain < 2 || !colon(rows[i]))
  return rows.map((row, i) => {
    if (row.kind !== 'text') return row.kind
    if (lead(i) && ABOUT.test(row.text)) return 'about'
    if (heads(i)) return 'title'
    // Общее имя над разделом («Индивидуальные части» → «Вентиляция») само по себе лишнее.
    if (above(i)) return heads(i + 1) ? 'skip' : 'title'
    if (/^заключение[.:]?$/iu.test(row.text)) return 'skip'
    const more = rows.slice(i + 1).some((next) => next.kind === 'list')
    return more ? 'text' : 'end'
  })
}

/**
 * Разделы и то, что к программе не относится.
 * @param {Row[]} rows
 */
function sections(rows) {
  const kinds = meaning(rows)
  /** @type {{ title: string, lines: string[], topics: number }[]} */
  const list = []
  /** @type {string[]} */
  const about = []
  /** @type {string[]} */
  const images = []
  let aside = true
  rows.forEach((row, i) => {
    const last = list.at(-1)
    const target = aside || !last ? about : last.lines
    switch (kinds[i]) {
      case 'image':
        images.push(row.text)
        break
      case 'title':
        aside = false
        list.push({ title: title(row.text), lines: [], topics: 0 })
        break
      case 'about':
        aside = true
        about.push('', row.text, '')
        break
      case 'list':
        target.push(`- ${row.text}`)
        if (last && !aside) last.topics += 1
        break
      case 'text':
        target.push('', row.text, '')
        break
      case 'end':
        about.push('', row.text)
        break
      default:
    }
  })
  return { list, about, images }
}

/** @param {string} text @returns {{ title: string, body: string, topics: number }} */
function phrases(text) {
  const parts = text.split(/(?<=[.!?])\s+(?=[А-ЯЁA-Z\d])/u).map((part) => part.trim())
  const [first = '', ...rest] = parts
  return {
    title: title(first),
    body: rest.map((part) => `- ${part}`).join('\n'),
    topics: rest.length,
  }
}

/**
 * @param {string | null | undefined} markup описание курса
 * @returns {Program | null} null — программы в тексте нет
 */
export function looseProgram(markup) {
  const rows = String(markup ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => ({ line, row: toRow(line) }))
  const heading = rows.findLastIndex(({ row }) => row.kind === 'text' && START.test(row.text))
  const first = rows.findIndex(
    ({ row }, i) =>
      short(row) &&
      rows[i + 1]?.row.kind === 'list' &&
      !ABOUT.test(row.text) &&
      !/^продолж/iu.test(row.text),
  )
  const from = heading >= 0 ? heading + 1 : first
  if (from < 0) return null
  const before = rows
    .slice(0, heading >= 0 ? heading : from)
    .filter(({ row }) => row.kind !== 'text' || !START.test(row.text))
  const part = rows.slice(from).map(({ row }) => row)
  const { list, about, images } = sections(part)
  /** @type {{ title: string, body: string, topics: number }[]} */
  let modules = list.map((item) => ({
    title: item.title,
    body: item.lines.join('\n').trim(),
    topics: item.topics,
  }))
  let rest = about
  if (modules.length < 2) {
    const topics = part.filter((row) => row.kind === 'list').map((row) => row.text)
    if (heading < 0 || topics.length < TOPICS_MIN) return null
    const parsed = topics.map(phrases)
    const long = parsed.filter((item) => item.topics >= PHRASES_MIN - 1).length
    modules =
      long > parsed.length / 2
        ? parsed
        : topics.map((text) => ({ title: text.replace(/[.;,:]\s*$/u, ''), body: '', topics: 0 }))
    rest = part.flatMap((row) => (row.kind === 'text' ? ['', row.text] : []))
  }
  const intro = [
    ...before.flatMap(({ line, row }) => (row.kind === 'list' ? [`- ${row.text}`] : ['', line])),
    ...rest,
  ]
  return {
    // Список отделяется пустой строкой с обеих сторон: иначе разметка сайта не видит абзац.
    intro: intro
      .join('\n')
      .replace(/^([^\n-].*)\n(?=- )/gmu, '$1\n\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    title:
      rows[heading] && /семинар/iu.test(rows[heading].row.text)
        ? 'Программа семинара'
        : 'Программа курса',
    lead: '',
    modules: modules.map((item, i) => ({ number: i + 1, subtitle: null, ...item })),
    outro: images.join('\n\n'),
    flat: modules.every((item) => !item.body),
  }
}
