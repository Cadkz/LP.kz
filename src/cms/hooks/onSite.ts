/**
 * Кнопка «Просмотр» у записи в админке: открывает её страницу на сайте. Адреса ещё нет или запись
 * скрыта — кнопки нет, чтобы не вести на «Страница не найдена».
 */
export const onSite = (path: string) => (doc: Record<string, unknown>) =>
  typeof doc.slug === 'string' && doc.slug && doc.status === 'published'
    ? `${path}/${doc.slug}`
    : null
