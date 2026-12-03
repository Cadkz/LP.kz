// Текст новостей и страниц хранится разметкой HTML. Пишут его редакторы, но текст может прийти
// и копированием с чужого сайта, поэтому перед показом убираем то, что может выполнить код:
// скрипты, встроенные объекты, обработчики событий и ссылки javascript:. Видео YouTube остаётся.

const DROP_WITH_CONTENT = /<(script|style|object|embed|form|noscript)\b[\s\S]*?<\/\1\s*>/gi
const DROP_TAGS =
  /<\/?(script|style|object|embed|form|input|button|textarea|select|link|meta|base)\b[^>]*>/gi
const IFRAME = /<iframe\b([^>]*)>[\s\S]*?<\/iframe\s*>|<iframe\b([^>]*)\/?>/gi
const YOUTUBE =
  /\bsrc\s*=\s*["']https:\/\/(?:www\.)?(?:youtube\.com|youtube-nocookie\.com)\/embed\/[\w-]+[^"']*["']/i
const EVENT_ATTR = /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi
const BAD_URL =
  /\s(href|src|xlink:href|action|formaction)\s*=\s*(["']?)\s*(?:javascript|vbscript|data:(?!image\/(?:png|jpe?g|gif|webp);))[^"'\s>]*\2/gi

/**
 * Безопасная разметка для показа на сайте.
 * @param {string | null | undefined} html
 */
export function safeHtml(html) {
  return String(html ?? '')
    .replace(DROP_WITH_CONTENT, '')
    .replace(IFRAME, (whole, a, b) => {
      const attrs = a ?? b ?? ''
      return YOUTUBE.test(attrs) ? whole : ''
    })
    .replace(DROP_TAGS, '')
    .replace(EVENT_ATTR, '')
    .replace(BAD_URL, ' $1="#"')
}
