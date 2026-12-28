import type { ListViewServerPropsOnly } from 'payload'
import type { MoneyState } from '@/domain/orderMoney.mjs'
import styles from './OrderFilters.module.css'

const LIST = '/admin/collections/orders'
const FILTERS: { state: MoneyState; label: string }[] = [
  { state: 'waiting', label: 'Ждут оплаты' },
  { state: 'partial', label: 'Ждут доплату' },
  { state: 'card', label: 'Ждут оплаты картой' },
  { state: 'paid', label: 'Оплачены' },
  { state: 'none', label: 'Без оплаты' },
  { state: 'refunded', label: 'Деньги вернули' },
  { state: 'check', label: 'Проверить платёж' },
  { state: 'closed', label: 'Не состоялись' },
]

const query = (state: MoneyState) => `where[or][0][and][0][moneyState][equals]=${state}`

/** Выбранный отбор — из адреса страницы (как его разбирает Payload). */
function current(searchParams: ListViewServerPropsOnly['searchParams']) {
  const text = JSON.stringify(searchParams ?? {})
  return FILTERS.find(({ state }) => new RegExp(`moneyState[^}]*${state}"`).test(text))?.state
}

/**
 * Быстрый отбор над списком заказов: «Ждут оплаты» — по кому проверить деньги в Kaspi и банке,
 * «Ждут доплату» — бронь есть, остатка нет, «Без оплаты» — резерв, заявки без даты и записи (№ 44). Рядом — сколько таких заказов.
 */
export async function OrderFilters({ payload, searchParams }: ListViewServerPropsOnly) {
  const counts = await Promise.all(
    FILTERS.map(({ state }) =>
      payload.count({
        collection: 'orders',
        where: { moneyState: { equals: state } },
        overrideAccess: true,
      }),
    ),
  )
  const active = current(searchParams)
  return (
    <nav className={styles.root} aria-label="Отбор заказов по оплате">
      <a href={LIST} className={styles.link} aria-current={active ? undefined : 'page'}>
        Все
      </a>
      {FILTERS.map(({ state, label }, index) => {
        const count = counts[index]?.totalDocs ?? 0
        // Редкие случаи показываем, только когда такие заказы есть.
        if ((state === 'check' || state === 'refunded') && !count) return null
        return (
          <a
            key={state}
            href={`${LIST}?${query(state)}`}
            className={styles.link}
            aria-current={active === state ? 'page' : undefined}
          >
            {label}: {count}
          </a>
        )
      })}
    </nav>
  )
}
