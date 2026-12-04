// @ts-check
// Сообщение в WhatsApp со страницы курса: шаблон из «Страница курса — общие блоки», в нём
// {курс} и {старт}. Нет дат — кусок «, старт {старт}» убирается целиком.

export const DEFAULT_WHATSAPP_TEXT = 'Здравствуйте! Вопрос по курсу «{курс}», старт {старт}.'

/**
 * @param {string | null | undefined} template
 * @param {{ course: string, start?: string | null }} values
 */
export function whatsappMessage(template, { course, start }) {
  let text = (template ?? '').trim() || DEFAULT_WHATSAPP_TEXT
  text = start
    ? text.replaceAll('{старт}', start)
    : text.replace(/[,;:\s–—-]*(?:старт|начало|даты?)?[:\s]*\{старт\}/giu, '')
  return text
    .replaceAll('{курс}', course)
    .replace(/\s{2,}/g, ' ')
    .trim()
}

/**
 * Ссылка wa.me с готовым текстом; нет номера WhatsApp — null.
 * @param {string | null | undefined} href ссылка вида https://wa.me/77019247880
 * @param {string} message
 */
export function whatsappLink(href, message) {
  return href ? `${href}?text=${encodeURIComponent(message)}` : null
}
