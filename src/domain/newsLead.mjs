// @ts-check
// Анонс новости в начале её страницы (18.12.2026). На старом сайте анонс — обрезанное начало текста:
// человек читал одно и то же дважды подряд. Такой анонс на странице не показываем, в списке он
// нужен. Проверяет tests/newsLead.test.mjs.

/** @param {string} text без разметки, регистра и пунктуации */
const plain = (text) =>
  text
    .replace(/<[^>]+>/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/**
 * @param {string | null | undefined} excerpt
 * @param {string | null | undefined} body
 * @returns {string | null} анонс, если он не повторяет начало текста
 */
export function newsLead(excerpt, body) {
  const lead = plain(String(excerpt ?? ''))
  if (!lead) return null
  return plain(String(body ?? '')).startsWith(lead) ? null : (excerpt?.trim() ?? null)
}
