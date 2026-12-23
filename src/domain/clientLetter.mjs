// @ts-check
// Вид писем клиенту: из одних и тех же блоков собираются простой текст и письмо с оформлением.
// Правило (владелец, 23.12.2026): письмо — для ученика. Сверху курс, даты и что делать дальше;
// номер заказа, карта и прочее нужное центру — мелко в конце. Стили только в атрибутах: почтовые
// программы отбрасывают таблицы стилей. Цвета — палитра центра (docs/DESIGN.md).

/**
 * @typedef {{ kind: 'title', text: string }
 *   | { kind: 'text', text: string }
 *   | { kind: 'facts', title: string, rows: [label: string, value: string][] }
 *   | { kind: 'button', label: string, url: string }
 *   | { kind: 'links', title: string, items: { label: string, url: string }[], note?: string }
 *   | { kind: 'small', lines: string[] }} LetterBlock
 */

/** @param {string} value */
const escapeHtml = (value) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')

const INK = '#473c3c'
const MUTED = '#6f6464'
const RED = '#c62f32'
const LINE = '#e4dcc9'
const PAPER = '#f8f5f0'
const SIGN = 'Учебный центр «Лайн-Практик», l-p.kz'

/** @param {LetterBlock} block @returns {string[]} */
function textLines(block) {
  if (block.kind === 'title' || block.kind === 'text') return [block.text]
  if (block.kind === 'facts')
    return [block.title, ...block.rows.map(([label, value]) => `${label}: ${value}`)]
  if (block.kind === 'button') return [`${block.label}: ${block.url}`]
  if (block.kind === 'links')
    return [
      `${block.title}:`,
      ...block.items.map((item) => `${item.label}: ${item.url}`),
      ...(block.note ? [block.note] : []),
    ]
  return block.lines
}

/** @param {LetterBlock} block @returns {string} */
function htmlBlock(block) {
  if (block.kind === 'title')
    return `<h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:${INK}">${escapeHtml(block.text)}</h1>`
  if (block.kind === 'text')
    return `<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${escapeHtml(block.text)}</p>`
  if (block.kind === 'facts') {
    const rows = block.rows
      .map(
        ([label, value]) =>
          `<tr><td style="padding:4px 16px 4px 0;font-size:14px;line-height:1.5;color:${MUTED};vertical-align:top;white-space:nowrap">${escapeHtml(label)}</td><td style="padding:4px 0;font-size:16px;line-height:1.5;vertical-align:top">${escapeHtml(value)}</td></tr>`,
      )
      .join('')
    return `<div style="margin:0 0 16px;padding:16px;background:${PAPER};border:1px solid ${LINE};border-radius:12px"><p style="margin:0 0 8px;font-size:18px;line-height:1.35;font-weight:bold">${escapeHtml(block.title)}</p><table role="presentation" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${rows}</table></div>`
  }
  if (block.kind === 'button')
    return `<p style="margin:0 0 16px"><a href="${escapeHtml(block.url)}" style="display:inline-block;padding:12px 24px;background:${RED};color:#ffffff;font-size:16px;font-weight:bold;text-decoration:none;border-radius:8px">${escapeHtml(block.label)}</a></p>`
  if (block.kind === 'links') {
    const items = block.items
      .map(
        (item) =>
          `<a href="${escapeHtml(item.url)}" style="color:${RED}">${escapeHtml(item.label)}</a>`,
      )
      .join('<br>')
    const note = block.note
      ? `<br><span style="color:${MUTED}">${escapeHtml(block.note)}</span>`
      : ''
    return `<p style="margin:0 0 16px;font-size:14px;line-height:1.6">${escapeHtml(block.title)}:<br>${items}${note}</p>`
  }
  return `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${LINE};font-size:14px;line-height:1.5;color:${MUTED}">${block.lines.map(escapeHtml).join('<br>')}</p>`
}

/**
 * Письмо из блоков: `text` — для почты без оформления, `html` — с карточкой курса и кнопкой.
 * @param {LetterBlock[]} blocks
 */
export function clientLetter(blocks) {
  return {
    text: [...blocks.map((block) => textLines(block).join('\n')), SIGN].join('\n\n'),
    html: `<!doctype html><html lang="ru"><body style="margin:0;padding:0;background:#ffffff"><div style="max-width:600px;margin:0 auto;padding:24px 16px;font-family:Arial,Helvetica,sans-serif;color:${INK}">${blocks.map(htmlBlock).join('')}<p style="margin:16px 0 0;font-size:14px;color:${MUTED}">${escapeHtml(SIGN)}</p></div></body></html>`,
  }
}

/** «Курс» или «Курс и ещё 2» — для темы письма. @param {string[]} titles */
export const coursesTitle = (titles) =>
  `${titles[0] ?? 'курс'}${titles.length > 1 ? ` и ещё ${titles.length - 1}` : ''}`

/**
 * Даты из заказа для клиента: в заказе перед ними стоит код группы («2701-ACAD, 12–25 января…») —
 * он нужен центру, не ученику.
 * @param {string | null | undefined} text
 */
export const clientLaunch = (text) =>
  (text ?? '').replace(/^[^\s,]+-[^\s,]*,\s*/, '') || 'дату подберёт менеджер'
