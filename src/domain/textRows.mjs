// @ts-check
// Текстовая страница строками «заголовок слева — текст справа» (18.12.2026): разметка делится по
// заголовкам «## ». Текст до первого заголовка — строка без названия.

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
    if (heading) rows.push({ title: (heading[1] ?? '').replace(/:$/, ''), lines: [] })
    else rows.at(-1)?.lines.push(line)
  }
  return rows
    .map((row) => ({ title: row.title, body: row.lines.join('\n').trim() }))
    .filter((row) => row.title || row.body)
}
