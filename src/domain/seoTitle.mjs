// @ts-check
// Заголовок страницы в поиске и во вкладке (17.12.2026). Google и Яндекс показывают примерно 60–70
// знаков: раньше у 157 страниц из 238 конец заголовка обрезался, а начиналось с «Онлайн курс «…».
// Чистые функции — проверяет tests/seoTitle.test.mjs.

import { shortCourseTitle } from './courseTitle.mjs'

/** Сколько знаков заголовка видно в выдаче. */
export const TITLE_MAX = 70
const BRAND = 'Лайн-Практик'
const BRAND_FULL = 'Учебный центр «Лайн-Практик»'

/** Первый вариант, который помещается; не помещается ни один — последний, самый короткий. */
const fitting = (/** @type {string[]} */ variants) =>
  variants.find((text) => text.length <= TITLE_MAX) ?? variants.at(-1) ?? ''

/** Заголовок обычной страницы: название и имя центра, сколько помещается. @param {string} title */
export function pageTitle(title) {
  return fitting([`${title} — ${BRAND_FULL}`, `${title} — ${BRAND}`, title])
}

/** Что это за запись, уже понятно из названия: «Семинар…», «Сертификация…», «Полный курс…». */
const SELF_NAMED = /курс|семинар|вебинар|сертификац|тренинг|практикум|запис/iu

/**
 * Заголовок курса: короткое название, потом формат словами, которые набирают в поиске. Формат — только
 * тот, что стоит у курса в админке.
 * @param {string} title полное название
 * @param {string | null | undefined} own «Короткое название» из админки
 * @param {readonly ('offline' | 'online')[]} formats
 */
export function courseTitle(title, own, formats) {
  const name = shortCourseTitle(title, own)
  if (SELF_NAMED.test(name)) return fitting([`${name} — ${BRAND}`, name])
  const offline = formats.includes('offline')
  const online = formats.includes('online')
  const kind = /в\s+записи/iu.test(title)
    ? 'курс в записи'
    : offline && online
      ? 'курс в Астане и онлайн'
      : offline
        ? 'курс в Астане'
        : online
          ? 'онлайн-курс'
          : 'курс'
  return fitting([`${name} — ${kind} | ${BRAND}`, `${name} — ${kind}`, `${name} — ${BRAND}`, name])
}
