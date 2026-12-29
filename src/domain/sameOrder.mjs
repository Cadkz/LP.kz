// @ts-check
// «Вы уже оформили этот курс» (аудит 28.12.2026, № 14): тот же курс и та же группа в прежнем заказе, который
// ещё в силе. Чистые функции — проверяет tests/sameOrder.test.mjs. Чьи заказы можно смотреть, решает
// src/lib/sameOrder.ts.

/** Заявка полугодовой давности — уже не повод говорить «вы это оформляли». */
export const SAME_ORDER_DAYS = 180

/**
 * @typedef {{ course: number, launch: number | null }} Wanted     строка корзины: ID курса и группы
 * @typedef {{ course: number | null, launch: number | null, title: string, refusedAt?: string | null }} Ordered
 */

/** Закрытый заказ и возврат — не «уже оформлен». @param {string | null | undefined} moneyState */
export const orderInForce = (moneyState) => moneyState !== 'closed' && moneyState !== 'refunded'

/**
 * Названия курсов корзины, которые уже есть в этом заказе. Группа — та же самая; заявка без даты — такая же
 * заявка без даты. Другая группа того же курса — не повтор.
 * @param {Wanted[]} wanted
 * @param {Ordered[]} ordered
 */
export function sameCourses(wanted, ordered) {
  return ordered
    .filter(
      (item) =>
        !item.refusedAt &&
        item.course !== null &&
        wanted.some((line) => line.course === item.course && line.launch === item.launch),
    )
    .map((item) => item.title)
}
