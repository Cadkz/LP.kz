import { BookOpen, CreditCard, FileText } from 'lucide-react'
import type { OrderView } from '@/lib/cabinet/orders'
import { formatKzt } from '@/lib/format'
import { BonusIcon } from '../BonusIcon/BonusIcon'
import { Button, ButtonLink } from '../Button/Button'
import styles from './CabinetOrder.module.css'

const ICON = { size: 20, strokeWidth: 1.75, 'aria-hidden': true } as const

/** Кнопка карты: ведёт на страницу оплаты заказа; в просмотре сотрудника не нажимается. */
function PayByCard({ card }: { card: NonNullable<OrderView['card']> }) {
  const label = (
    <>
      <CreditCard {...ICON} />
      Оплатить картой {formatKzt(card.amount)}
    </>
  )
  return card.href ? (
    <ButtonLink href={card.href} block>
      {label}
    </ButtonLink>
  ) : (
    <Button disabled block>
      {label}
    </Button>
  )
}

/** Всего, оплачено, осталось — и что с этим делать. */
function Money({ order }: { order: OrderView }) {
  return (
    <div className={styles.money}>
      {order.total > 0 && (
        <dl className={styles.sums}>
          <div>
            <dt>Всего</dt>
            <dd>{formatKzt(order.total)}</dd>
          </div>
          <div>
            <dt>Оплачено</dt>
            <dd>{formatKzt(order.received)}</dd>
          </div>
          <div className={order.left > 0 ? styles.left : undefined}>
            <dt>Осталось</dt>
            <dd>{formatKzt(order.left)}</dd>
          </div>
        </dl>
      )}
      {(order.card || order.invoice) && (
        <div className={styles.actions}>
          {order.card && <PayByCard card={order.card} />}
          {order.invoice && (
            <ButtonLink href={order.invoice} variant="outline" external block>
              <FileText {...ICON} />
              Счёт (PDF)
            </ButtonLink>
          )}
        </div>
      )}
    </div>
  )
}

/**
 * Заказ покупателя (18.12.2026): слева курсы и пояснение, справа деньги и кнопки оплаты. От 760 px
 * ширины списка — в две колонки, уже — друг под другом.
 */
export function CabinetOrder({ order }: { order: OrderView }) {
  return (
    <li className={styles.order}>
      <div className={styles.head}>
        <div>
          <h2 className={styles.title}>Заказ от {order.date}</h2>
          <p className={styles.number}>{order.number}</p>
        </div>
        <span className={`${styles.state} ${order.state === 'paid' ? styles.paid : ''}`}>
          {order.stateLabel}
        </span>
      </div>
      <div className={styles.body}>
        <div className={styles.about}>
          <ul className={styles.courses}>
            {order.courses.map((course, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: строки заказа не меняются и не переставляются
              <li key={i}>
                <BookOpen {...ICON} />
                <span>
                  <span className={styles.course}>{course.title}</span>
                  <span className={styles.muted}>
                    {[course.when, course.people > 1 ? `человек: ${course.people}` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          {order.hint && <p className={styles.hint}>{order.hint}</p>}
          {order.bonus && (
            <p className={styles.bonus}>
              <BonusIcon />
              Бонусы за заказ: {formatKzt(order.bonus.amount)}, действуют до {order.bonus.until}
            </p>
          )}
        </div>
        <Money order={order} />
      </div>
    </li>
  )
}
