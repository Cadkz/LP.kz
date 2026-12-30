import type { OrdersView } from '@/lib/cabinet/orders'
import { formatKzt } from '@/lib/format'
import { BonusIcon } from '../BonusIcon/BonusIcon'
import { ButtonLink } from '../Button/Button'
import { CabinetOrder } from '../CabinetOrder/CabinetOrder'
import { EmptyState } from '../EmptyState/EmptyState'
import { BonusScene } from '../graphics/BonusScene'
import { PageIntro } from '../PageIntro/PageIntro'
import styles from './CabinetOrders.module.css'

/** «Мои заказы»: сверху — сколько бонусов осталось, ниже заказы, новые первыми. */
export function CabinetOrders({ orders, bonus }: OrdersView) {
  return (
    <>
      <PageIntro title="Мои заказы" />
      {orders.length === 0 ? (
        <EmptyState
          text="Заказов на эту почту нет. Если курс оплатил другой человек или организация, заказ видит тот, кто его оформил."
          actions={<ButtonLink href="/cabinet">Мои курсы</ButtonLink>}
        />
      ) : (
        <div className={styles.page}>
          {bonus.balance > 0 && (
            <section className={styles.bonus} aria-labelledby="bonus">
              <span className={styles.coin}>
                <BonusIcon />
              </span>
              <h2 id="bonus" className={styles.title}>
                Ваши бонусы: {formatKzt(bonus.balance)}
              </h2>
              <p>
                1 бонус = 1 ₸. Начисляем за полностью оплаченные заказы.
                {bonus.until && ` Ближайшие сгорают после ${bonus.until}.`} Чтобы оплатить ими
                следующий курс, оформите заказ и напишите менеджеру.
              </p>
              <div className={styles.scene}>
                <BonusScene />
              </div>
            </section>
          )}
          <ul className={styles.list}>
            {orders.map((order) => (
              <CabinetOrder key={order.id} order={order} />
            ))}
          </ul>
        </div>
      )}
    </>
  )
}
