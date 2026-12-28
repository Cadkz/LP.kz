// @ts-check
// Счёт бонусов клиента (22.12.2026). Остаток нигде не хранится — считается каждый раз по заказам:
// положено за полностью оплаченные, потрачено — отметками «Бонусы». Поэтому возврат денег сам
// убирает бонусы, а отмена оплаты бонусами возвращает их с прежним сроком.

/**
 * @typedef {{ amount: number, from: string, until: string }} BonusLot   дни ГГГГ-ММ-ДД
 * @typedef {{ amount: number, day: string }} BonusSpend
 */

/**
 * Сколько бонусов можно потратить сегодня и до какого дня действует ближайшая часть. Тратятся
 * сначала те, что сгорят раньше. Если за заказ, чьи бонусы уже потратили, вернули деньги, недостача
 * вычитается из остальных бонусов; меньше нуля остаток не бывает.
 * @param {BonusLot[]} earned
 * @param {BonusSpend[]} spent
 * @param {string} today
 * @returns {{ balance: number, until: string | null }}
 */
export function bonusAccount(earned, spent, today) {
  const lots = earned
    .map((lot) => ({ ...lot }))
    .sort((a, b) => a.until.localeCompare(b.until) || a.from.localeCompare(b.from))
  /** Списать с подходящих частей, вернуть недостачу. */
  const take = (/** @type {number} */ amount, /** @type {(lot: BonusLot) => boolean} */ fits) => {
    let rest = amount
    for (const lot of lots) {
      if (!rest) break
      if (!fits(lot)) continue
      const part = Math.min(lot.amount, rest)
      lot.amount -= part
      rest -= part
    }
    return rest
  }
  let debt = 0
  for (const spend of [...spent].sort((a, b) => a.day.localeCompare(b.day)))
    debt += take(spend.amount, (lot) => lot.from <= spend.day && lot.until >= spend.day)
  const alive = (/** @type {BonusLot} */ lot) => lot.until >= today
  if (debt) take(debt, alive)
  const left = lots.filter((lot) => alive(lot) && lot.amount > 0)
  return {
    balance: left.reduce((sum, lot) => sum + lot.amount, 0),
    until: left[0]?.until ?? null,
  }
}

/**
 * Чем из бонусов заплатили за заказ: отметки «Бонусы» минус бонусы, которые вернули. Возвращаем с последних.
 * @param {{ state?: string | null, what?: string | null, method: string, amount: number, createdAt: string }[]} marks
 *   отметки одного заказа
 * @returns {{ amount: number, createdAt: string }[]}
 */
export function spentBonus(marks) {
  const own = marks.filter((mark) => mark.state === 'active' && mark.method === 'bonus')
  let back = own
    .filter((mark) => mark.what === 'refund')
    .reduce((sum, mark) => sum + mark.amount, 0)
  return own
    .filter((mark) => mark.what !== 'refund')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .flatMap(({ amount, createdAt }) => {
      const off = Math.min(amount, back)
      back -= off
      return amount > off ? [{ amount: amount - off, createdAt }] : []
    })
}
