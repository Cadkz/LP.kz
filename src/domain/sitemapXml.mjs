// @ts-check
// Разметка карты сайта (протокол sitemaps.org): карта раздела (urlset) и оглавление (sitemapindex).
// Перенесено с cad.kz. Свои функции вместо встроенной карты Next.js: у неё одна карта на сайт,
// а оглавление по разделам Next.js не строит. Вывод тот же, что у Next.js, плюс
// экранирование знаков &, <, >, " и ' в адресах.

/** @param {string} value */
const esc = (value) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')

/**
 * @typedef {{
 *   url: string,
 *   lastModified?: string | Date,
 *   priority?: number,
 *   alternates?: { languages?: Record<string, string> },
 * }} SitemapEntry
 */

/**
 * Карта раздела.
 * @param {SitemapEntry[]} entries
 */
export function urlsetXml(entries) {
  const hasAlternates = entries.some(
    (item) => Object.keys(item.alternates?.languages ?? {}).length > 0,
  )
  let out = '<?xml version="1.0" encoding="UTF-8"?>\n'
  out += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'
  out += hasAlternates ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml">\n' : '>\n'
  for (const item of entries) {
    out += `<url>\n<loc>${esc(item.url)}</loc>\n`
    for (const [lang, href] of Object.entries(item.alternates?.languages ?? {})) {
      out += `<xhtml:link rel="alternate" hreflang="${esc(lang)}" href="${esc(href)}" />\n`
    }
    if (item.lastModified) {
      const date =
        item.lastModified instanceof Date ? item.lastModified.toISOString() : item.lastModified
      out += `<lastmod>${esc(date)}</lastmod>\n`
    }
    if (typeof item.priority === 'number') out += `<priority>${item.priority}</priority>\n`
    out += '</url>\n'
  }
  return `${out}</urlset>\n`
}

/**
 * Оглавление: ссылки на карты разделов.
 * @param {{ url: string, lastModified?: string }[]} maps
 */
export function sitemapIndexXml(maps) {
  let out = '<?xml version="1.0" encoding="UTF-8"?>\n'
  out += '<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
  for (const map of maps) {
    out += `<sitemap>\n<loc>${esc(map.url)}</loc>\n`
    if (map.lastModified) out += `<lastmod>${esc(map.lastModified)}</lastmod>\n`
    out += '</sitemap>\n'
  }
  return `${out}</sitemapindex>\n`
}
