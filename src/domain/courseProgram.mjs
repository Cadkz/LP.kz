// @ts-check
// Программа курса карточками (замечание владельца 04.12.2026: сплошной текст программы слишком
// длинный). Описание курса в админке не меняется: при выводе текст делится на вступление,
// программу («## Программа курса» и модули «### 1. …» / «### День 1») и то, что после неё.
// Нет хотя бы двух модулей — null, страница показывает текст целиком, как раньше.

const H2 = /^##\s+(.+?)\s*$/
const H3 = /^###\s+(.+?)\s*$/
const LIST_ITEM = /^\s*(?:[-*]\s|\d+[.)]\s)/
/** «День 1», «Модуль 2», «Урок 3» — название без смысла: подзаголовком станет первый абзац. */
const GENERIC = /^(?:день|модуль|урок|неделя|занятие|блок|раздел|часть)\s*\d+\.?$/iu

/**
 * @typedef {{ number: number, title: string, subtitle: string | null, body: string, topics: number }} Module
 * @typedef {{ intro: string, title: string, lead: string, modules: Module[], outro: string }} Program
 */

/**
 * @param {string[]} lines строки модуля без заголовка
 * @param {number} index
 * @param {string} heading
 * @returns {Module}
 */
function toModule(lines, index, heading) {
  const numbered = /^(\d+)[.)]\s*(.+)$/u.exec(heading)
  const title = numbered?.[2]?.trim() ?? heading
  const number = numbered ? Number(numbered[1]) : index + 1
  let body = lines.join('\n').trim()
  let subtitle = null
  if (GENERIC.test(title)) {
    const first = lines.findIndex((line) => line.trim())
    const line = lines[first]?.trim() ?? ''
    if (line && !LIST_ITEM.test(line) && !line.startsWith('#') && line.length <= 120) {
      subtitle = line.replace(/[:：]\s*$/u, '')
      body = lines
        .slice(first + 1)
        .join('\n')
        .trim()
    }
  }
  return {
    number,
    title,
    subtitle,
    body,
    topics: lines.filter((line) => LIST_ITEM.test(line)).length,
  }
}

/**
 * @param {string | null | undefined} markup описание курса (разметка сайта)
 * @returns {Program | null}
 */
export function splitProgram(markup) {
  const lines = String(markup ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')
  let start = lines.findIndex((line) => /программ/iu.test(H2.exec(line)?.[1] ?? ''))
  const title =
    start >= 0 ? (H2.exec(lines[start] ?? '')?.[1] ?? 'Программа курса') : 'Программа курса'
  if (start < 0) start = lines.findIndex((line) => H3.test(line)) - 1
  if (start < -1) return null
  const after = start + 1
  const end = (() => {
    const next = lines.findIndex((line, i) => i > after && H2.test(line))
    return next < 0 ? lines.length : next
  })()
  const firstModule = lines.findIndex((line, i) => i >= after && i < end && H3.test(line))
  if (firstModule < 0) return null
  /** @type {Module[]} */
  const modules = []
  let heading = ''
  /** @type {string[]} */
  let body = []
  for (let i = firstModule; i < end; i += 1) {
    const match = H3.exec(lines[i] ?? '')
    if (match) {
      if (heading) modules.push(toModule(body, modules.length, heading))
      heading = match[1] ?? ''
      body = []
    } else body.push(lines[i] ?? '')
  }
  if (heading) modules.push(toModule(body, modules.length, heading))
  if (modules.length < 2) return null
  return {
    intro: lines.slice(0, Math.max(0, start)).join('\n').trim(),
    title,
    lead: lines.slice(after, firstModule).join('\n').trim(),
    modules,
    outro: lines.slice(end).join('\n').trim(),
  }
}

/** «12 тем», «1 тема», «3 темы». */
export function topicsLabel(/** @type {number} */ count) {
  const mod10 = count % 10
  const mod100 = count % 100
  const word =
    mod10 === 1 && mod100 !== 11
      ? 'тема'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'темы'
        : 'тем'
  return `${count} ${word}`
}
