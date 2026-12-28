// @ts-check
// «468 отзывов» у заголовка главной и на странице курса (аудит 25.12.2026, № 11). Число — из базы.

import { plural } from './homeStats.mjs'

const NUMBER = new Intl.NumberFormat('ru')

/** «468 отзывов». @param {number} total */
export const reviewsText = (total) =>
  `${NUMBER.format(total)} ${plural(total, 'отзыв', 'отзыва', 'отзывов')}`

/**
 * Строка на странице курса: «468 отзывов, 25 — об этом курсе». У курса своих отзывов нет — говорим,
 * что число про весь центр: «468 отзывов о центре».
 * @param {number} total все отзывы на сайте
 * @param {number} own отзывы об этом курсе
 */
export function courseReviewsText(total, own) {
  if (total <= 0) return null
  return own > 0
    ? `${reviewsText(total)}, ${own} — об этом курсе`
    : `${reviewsText(total)} о центре`
}
