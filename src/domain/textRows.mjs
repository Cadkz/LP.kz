// @ts-check
// Текстовая страница строками «заголовок слева — текст справа» (18.12.2026): разметка делится по
// заголовкам «## ». Текст до первого заголовка — строка без названия. Со старого сайта часть
// заголовков пришла строками КАПСОМ («ОПЫТ РАБОТЫ») — это тоже разделы, капс убираем. Абзац,
// обёрнутый на старом сайте в заголовок (длиннее 90 знаков), остаётся текстом.

/** Раздел строкой капсом: только русские буквы, от шести, не пункт списка. */
const CAPS = /^[А-ЯЁ][А-ЯЁ ,/-]{4,48}[А-ЯЁ]:?$/u
const TITLE_MAX = 90

/** @param {string} text */
function sentenceCase(text) {
  const clean = text.replace(/:$/u, '').trim()
  return /^[А-ЯЁ\s,/-]+$/u.test(clean) ? clean.slice(0, 1) + clean.slice(1).toLowerCase() : clean
}

/**
 * @param {string | null | undefined} markup
 * @returns {{ title: string | null, body: string }[]}
 */
export function textRows(markup) {
  /** @type {{ title: string | null, lines: string[] }[]} */
  const rows = [{ title: null, lines: [] }]
  for (const line of String(markup ?? '')
    .replace(/\r\n?/g, '\n')
    .split('\n')) {
    const heading = /^##\s+(.+?)\s*$/.exec(line)
    const title = heading?.[1] ?? (CAPS.test(line.trim()) ? line.trim() : null)
    if (title && title.length <= TITLE_MAX) rows.push({ title: sentenceCase(title), lines: [] })
    else rows.at(-1)?.lines.push(heading?.[1] ?? line)
  }
  return rows
    .map((row) => ({ title: row.title, body: row.lines.join('\n').trim() }))
    .filter((row) => row.title || row.body)
}
