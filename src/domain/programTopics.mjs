// @ts-check
// Темы раздела программы для показа (замечание владельца 25.12.2026: программа — «просто жуть»).
// Текст в админке не меняется. «Стены. Способы создания и редактирования.» → «Стены» и пояснение
// бледнее; точка и точка с запятой в конце пункта не нужны; «ОСНОВЫ РАСЧЁТА» → «Основы расчёта».

const LIST = /^\s*(?:[-*•✓·]\s*|\d+[.)]\s+)/u
const IMAGE = /^\s*!\[/
/** «Стены. Способы…», «Деформации: крены…», «Крыши — мансарда»: коротко, что за тема, и подробности. */
const NAMED = /^([^.:—]{3,60}?)(?:\.\s+(?=[\p{Lu}\d])|:\s+|\s+—\s+)(\S.{2,})$/u
/** «Двери. Окна. Размещение» — вторая часть названия, а не пояснение. */
const ONE_WORD = /^(\p{Lu}[\p{L}-]{1,14})\.\s+(?=\p{Lu})(.+)$/u

/** @typedef {{ name: string, note: string | null }} Topic */
/** @typedef {{ title: string | null, text: string | null, topics: Topic[] }} TopicGroup */

const tidy = (/** @type {string} */ text) =>
  text
    .replace(/\*\*/g, '')
    .replace(/\s+[-–]\s+/g, ' — ')
    .replace(/\s+/g, ' ')
    .replace(/(?<!\bт)(?<!\.д)(?<!\.п)\s*[.;,]+\s*$/u, '')
    .trim()

/** @param {string} text @returns {Topic} */
export function splitTopic(text) {
  const line = tidy(text)
  const match = NAMED.exec(line)
  if (!match) return { name: line, note: null }
  let name = (match[1] ?? '').trim()
  let note = (match[2] ?? '').trim()
  const more = ONE_WORD.exec(note)
  if (more && !name.includes(' ')) {
    name = `${name}. ${more[1]}`
    note = more[2] ?? ''
  }
  return { name, note }
}

/**
 * Содержимое раздела: группы тем с подписью над ними. Картинки сюда не входят (bodyImages).
 * @param {string} body
 * @returns {TopicGroup[]}
 */
export function topicGroups(body) {
  const lines = body.split('\n').filter((line) => line.trim() && !IMAGE.test(line))
  /** @type {TopicGroup[]} */
  const groups = []
  lines.forEach((line, i) => {
    if (LIST.test(line)) {
      const last = groups.at(-1)
      const topic = splitTopic(line.replace(LIST, ''))
      if (!topic.name) return
      if (last) last.topics.push(topic)
      else groups.push({ title: null, text: null, topics: [topic] })
      return
    }
    const text = line
      .replace(/^#{2,4}\s+/, '')
      .replace(/\*\*/g, '')
      .trim()
    const next = lines[i + 1]
    const caption = text.length <= 120 && next !== undefined && LIST.test(next)
    groups.push(
      caption
        ? { title: text.replace(/\s*[:：.]\s*$/u, ''), text: null, topics: [] }
        : { title: null, text, topics: [] },
    )
  })
  return groups
}

/** Картинки раздела — разметкой сайта, как были. */
export const bodyImages = (/** @type {string} */ body) =>
  body
    .split('\n')
    .filter((line) => IMAGE.test(line))
    .join('\n\n')

/** О чём раздел одной строкой, пока он закрыт: первые темы без пояснений. */
export function topicsPreview(/** @type {string} */ body, limit = 4) {
  return topicGroups(body)
    .flatMap((group) => group.topics.map((topic) => topic.name))
    .slice(0, limit)
    .join(' · ')
}

const SMALL = new Set(
  'и в во с со к ко о об на по за из от до у а не для при под над без или'.split(' '),
)
const KEEP = new Set(['ЛИРА', 'СПДС', 'СКАД', 'ГОСТ', 'СНИП', 'ВЛСЕ'])

/** «ОБЩИЕ СВЕДЕНИЯ О BIM» → «Общие сведения о BIM». Сокращения до трёх букв не трогаем. */
export function calmCase(/** @type {string} */ text) {
  if (/\p{Ll}/u.test(text) || !/[А-ЯЁ]{4,}/u.test(text)) return text
  const calm = text.replace(/[А-ЯЁ]+/gu, (word) => {
    const small = word.toLowerCase()
    return KEEP.has(word) || (word.length <= 3 && !SMALL.has(small)) ? word : small
  })
  return calm.replace(/^[^\p{L}]*\p{L}/u, (start) => start.toUpperCase())
}

/** «6 разделов · 61 тема»; у списка без разделов — только темы. */
export function programSize(
  /** @type {{ modules: { topics: number }[], flat: boolean }} */ program,
) {
  const form = (/** @type {number} */ n, /** @type {[string, string, string]} */ words) => {
    const mod10 = n % 10
    const mod100 = n % 100
    if (mod10 === 1 && mod100 !== 11) return `${n} ${words[0]}`
    return `${n} ${mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? words[1] : words[2]}`
  }
  const topics = program.modules.reduce((sum, module) => sum + module.topics, 0)
  const count = program.modules.length
  if (program.flat) return form(count, ['тема', 'темы', 'тем'])
  const parts = form(count, ['раздел', 'раздела', 'разделов'])
  return topics ? `${parts} · ${form(topics, ['тема', 'темы', 'тем'])}` : parts
}
