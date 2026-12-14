// @ts-check
// Честная срочность (GROWTH 8, 14.12.2026): ранняя цена до даты и «осталось N мест» — только из
// того, что менеджер вписал у запуска в админке. Ранняя цена действует по дату включительно (день
// по Астане); свободные места менеджер правит сам, оплата картой на сайте уменьшает их сама.

/** Показывать «Осталось N мест», если свободных не больше стольких (по умолчанию). */
export const SEATS_HINT_DEFAULT = 5

/**
 * Цена запуска на сегодня: ранняя, если она задана, дешевле обычной и дата ещё не прошла.
 * @param {{ price?: number | null, earlyPrice?: number | null }} launch
 * @param {string} earlyUntil ГГГГ-ММ-ДД или ''
 * @param {string} today ГГГГ-ММ-ДД по Астане
 * @returns {{ price: number | null, regular: number | null, until: string | null }}
 */
export function launchPrice(launch, earlyUntil, today) {
  const price = launch.price && launch.price > 0 ? launch.price : null
  const early = launch.earlyPrice && launch.earlyPrice > 0 ? launch.earlyPrice : null
  if (price && early && early < price && earlyUntil && earlyUntil >= today)
    return { price: early, regular: price, until: earlyUntil }
  return { price, regular: null, until: null }
}

/**
 * Свободных мест у запуска: null — менеджер не вписал (ничего не показываем).
 * @param {number | null | undefined} seatsFree
 */
export function seatsLeft(seatsFree) {
  return typeof seatsFree === 'number' && Number.isInteger(seatsFree) && seatsFree >= 0
    ? seatsFree
    : null
}

/** @param {number} n */
function seatWord(n) {
  const last = n % 10
  const tens = n % 100
  if (last === 1 && tens !== 11) return 'место'
  if (last >= 2 && last <= 4 && (tens < 12 || tens > 14)) return 'места'
  return 'мест'
}

/**
 * Подпись у запуска: «Осталось 3 места», «Осталось одно место», «Мест нет»; null — не показывать
 * (не вписано или мест ещё много).
 * @param {number | null} left
 * @param {number} [hintMax]
 */
export function seatsHint(left, hintMax = SEATS_HINT_DEFAULT) {
  if (left === null) return null
  if (left === 0) return 'Мест нет'
  if (left > hintMax) return null
  if (left === 1) return 'Осталось одно место'
  return `Осталось ${left} ${seatWord(left)}`
}
