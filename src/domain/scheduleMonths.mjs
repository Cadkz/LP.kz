// @ts-check
// Расписание списком (мобильный аудит 08.12.2026): только группы, на которые можно записаться
// (уже идущие не показываем), строка месяцев для выбора и какой месяц показывать. Резерв с 25.12.2026
// свёрнут (UX-аудит № 19), поэтому «остальные месяцы» на телефоне считаем только по открытой записи.
// Проверяет tests/scheduleMonths.test.mjs.

/**
 * @template {{ start: string, state: string }} T
 * @param {T[]} launches запуски по дате старта
 * @param {unknown} param ?month= из адреса: ГГГГ-ММ, 'all' или пусто
 * @returns {{
 *   months: { key: string, count: number }[],
 *   shown: Map<string, T[]>,
 *   selected: string | null,
 *   phoneMonth: string | null,
 *   rest: number,
 * }}
 */
export function scheduleMonths(launches, param) {
  /** @type {Map<string, T[]>} */
  const all = new Map()
  for (const launch of launches) {
    if (launch.state === 'running') continue
    const key = launch.start.slice(0, 7)
    all.set(key, [...(all.get(key) ?? []), launch])
  }
  const months = [...all.entries()].map(([key, list]) => ({ key, count: list.length }))
  const selected = typeof param === 'string' && all.has(param) ? param : null
  if (selected) {
    return {
      months,
      shown: new Map([[selected, all.get(selected) ?? []]]),
      selected,
      phoneMonth: null,
      rest: 0,
    }
  }
  // Без выбора: на компьютере все месяцы, на телефоне — ближайший и кнопка «Все месяцы».
  const open = scheduleParts(all).find((part) => part.key === 'open')
  const [first] = open?.months ?? []
  const rest = open && first && param !== 'all' ? open.count - first[1].length : 0
  return { months, shown: all, selected: null, phoneMonth: rest && first ? first[0] : null, rest }
}

/**
 * Две части расписания (18.12.2026): куда можно записаться сейчас и резерв (старт позже трёх
 * месяцев). Месяц, в котором есть и то, и другое, попадает в обе.
 * @template {{ start: string, state: string }} T
 * @param {Map<string, T[]>} shown запуски по месяцам
 * @returns {{ key: 'open' | 'reserve', count: number, months: [string, T[]][] }[]}
 */
export function scheduleParts(shown) {
  return /** @type {const} */ (['open', 'reserve']).flatMap((key) => {
    /** @type {[string, T[]][]} */
    const months = [...shown].flatMap(([month, list]) => {
      const own = list.filter((launch) => (launch.state === 'reserve') === (key === 'reserve'))
      return own.length ? [/** @type {[string, T[]]} */ ([month, own])] : []
    })
    const count = months.reduce((sum, [, list]) => sum + list.length, 0)
    return count ? [{ key, count, months }] : []
  })
}
