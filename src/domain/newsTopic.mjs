// @ts-check
// Тема новости для карточки (владелец, 29.12.2026: «как на cad.kz — тема, дата, описание»). Рубрик в админке
// у новостей нет, поэтому тема выводится из вида записи и названия. Проверяет tests/newsTopic.test.mjs.

/** @type {[topic: string, match: RegExp][]} */
const TOPICS = [
  ['Семинар', /семинар|вебинар|мастер-класс/iu],
  ['Сертификация', /ваучер|сертификац|(?<![a-z])ac[pu](?![a-z])/iu],
  ['О центре', /партн[её]р|учебному центру|(?<!\d)\d+ лет(?![а-яё])/iu],
  ['Курс', /курс|обуч|осво[йи]|практикум|научит|проектируйте|навык/iu],
]

/**
 * @param {{ kind: string, title: string, excerpt?: string | null }} item
 * @returns {string}
 */
export function newsTopic({ kind, title, excerpt }) {
  if (kind === 'promotion') return 'Акция'
  if (kind === 'article') return 'Статья'
  const byTitle = TOPICS.find(([, match]) => match.test(title))
  if (byTitle) return byTitle[0]
  return /курс|обуч|групп/iu.test(excerpt ?? '') ? 'Курс' : 'Новость'
}
