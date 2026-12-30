// @ts-check

/** @param {string} text */
const plain = (text) =>
  text
    .replace(/\*\*/g, '')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim()

/**
 * Абзацы текста, которые на самом деле подзаголовки (на старом сайте их набирали обычной строкой), —
 * разметкой: «## » или «### ». Меняются только абзацы, целиком совпавшие со списком; остальное — как было.
 * @param {string} body
 * @param {{ sections?: string[], heads?: string[] }} marks sections — «## », heads — «### »
 */
export function markHeadings(body, { sections = [], heads = [] }) {
  return body
    .split(/(\n\s*\n)/)
    .map((chunk) => {
      const text = plain(chunk)
      if (!text) return chunk
      if (sections.includes(text)) return `## ${text}`
      if (heads.includes(text)) return `### ${text}`
      return chunk
    })
    .join('')
}
