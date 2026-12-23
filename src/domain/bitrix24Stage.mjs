// Стадия сделки после оплаты (23.12.2026): бронь — одна стадия, заказ оплачен полностью — другая.
// Сделку двигаем только вперёд по её воронке: менеджер мог увести её дальше или закрыть.

/** @typedef {import('./integrations').CrmPayment} CrmPayment */
/** @typedef {{ id: string, name: string, sort: number, closed: boolean }} Stage */

/**
 * Куда вести сделку после этого платежа; null — никуда. Коды стадий — из настроек сервера:
 * `paid` — первые деньги (бронь), `full` — заказ оплачен полностью. Если `full` не задан,
 * заказ, оплаченный сразу целиком, идёт в `paid`.
 * @param {CrmPayment} payment
 * @param {{ paid?: string, full?: string }} codes
 */
export function stageAfterPayment(payment, codes) {
  if (payment.state !== 'paid') return null
  const left = payment.manual ? payment.manual.left : payment.left
  if (left === 0 && codes.full) return codes.full
  const first = payment.manual ? payment.manual.first : payment.first !== false
  return (first && codes.paid) || null
}

/**
 * Справочник, где лежат стадии воронки: у общей (0) — без номера.
 * @param {string | number | null | undefined} categoryId
 */
export const stageDirectory = (categoryId) =>
  Number(categoryId) > 0 ? `DEAL_STAGE_${Number(categoryId)}` : 'DEAL_STAGE'

/**
 * Стадии по порядку воронки из ответа crm.status.list.
 * @param {unknown} rows
 * @returns {Stage[]}
 */
export function readStages(rows) {
  if (!Array.isArray(rows)) return []
  return rows
    .map((row) => ({
      id: String(row?.STATUS_ID ?? ''),
      name: String(row?.NAME ?? ''),
      sort: Number(row?.SORT) || 0,
      closed: row?.SEMANTICS === 'S' || row?.SEMANTICS === 'F',
    }))
    .filter((stage) => stage.id)
    .sort((a, b) => a.sort - b.sort)
}

/**
 * Двигать ли сделку: нужная стадия есть в её воронке и стоит дальше текущей, сделка не закрыта.
 * @param {Stage[]} stages
 * @param {string} current
 * @param {string} target
 */
export function movesForward(stages, current, target) {
  const from = stages.findIndex((stage) => stage.id === current)
  const to = stages.findIndex((stage) => stage.id === target)
  return to > from && from >= 0 && !stages[from]?.closed
}

/**
 * Стадии строками для админки и что выбрано в настройках.
 * @param {Stage[]} stages
 * @param {{ paid?: string, full?: string }} codes
 */
export function describeStages(stages, codes) {
  /** @param {string} label @param {string | undefined} code */
  const chosen = (label, code) => {
    if (!code) return `${label}: не выбрана, сделку двигает менеджер`
    const stage = stages.find((item) => item.id === code)
    return stage
      ? `${label}: ${stage.name}`
      : `${label}: кода ${code} в этой воронке нет — сделка двигаться не будет, проверьте переменную`
  }
  return [
    chosen('После брони', codes.paid),
    chosen('После полной оплаты', codes.full),
    'Стадии воронки по порядку:',
    ...stages.map((stage) => `${stage.id} = ${stage.name}${stage.closed ? ' (закрыта)' : ''}`),
  ]
}
