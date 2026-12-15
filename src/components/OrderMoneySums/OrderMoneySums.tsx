import { formatKzt } from '@/lib/format'
import type { OrderMoneyView } from '@/lib/orderMoney/view'
import styles from '../OrderMoney/OrderMoney.module.css'

/** Деньги по заказу словами и цифрами: состояние, всего, оплачено, осталось, бонусы, закрытие. */
export function OrderMoneySums({ money }: { money: OrderMoneyView }) {
  const sums = [
    { label: 'Всего', value: money.total },
    { label: 'Оплачено', value: money.received },
    { label: 'Осталось', value: money.left },
  ]
  return (
    <>
      <h3 className={styles.title}>{money.stateLabel}</h3>
      <dl className={styles.sums}>
        {sums.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{formatKzt(value)}</dd>
          </div>
        ))}
      </dl>
      {money.state === 'check' && <p className={styles.error}>{money.blocked}</p>}
      {money.bonus && <p className={styles.note}>{money.bonus}</p>}
      {money.closed && (
        <p className={styles.note}>
          Закрыл: {money.closed.who}, {money.closed.at}. Причина: {money.closed.reason}
        </p>
      )}
    </>
  )
}
