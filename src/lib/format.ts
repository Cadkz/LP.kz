/** Форматирование для интерфейса. Время — по Казахстану (UTC+5), без серверных зависимостей. */

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const dateTime = new Intl.DateTimeFormat('ru-RU', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'Etc/GMT-5',
})

/** 98600 → «98 600 ₸». */
export function formatKzt(amount: number) {
  return `${money.format(amount)} ₸`
}

/** ISO → «03.12.2026, 18:45» по Астане. */
export function formatDateTime(iso: string | null | undefined) {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : dateTime.format(date)
}
