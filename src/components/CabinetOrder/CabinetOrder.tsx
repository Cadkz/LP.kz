import { BookOpen, CreditCard, FileText } from 'lucide-react'
import Link from 'next/link'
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

type Course = OrderView['courses'][number]

/** «11–26 января 2027, Онлайн в Zoom · человек: 2» */
const courseMeta = (course: Course) =>
  [course.when, course.people > 1 ? `человек: ${course.people}` : null].filter(Boolean).join(' · ')

/** Несколько курсов в заказе — списком. */
function Courses({ courses }: { courses: Course[] }) {
  return (
    <ul className={styles.courses}>
      {courses.map((course, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: строки заказа не меняются и не переставляются
        <li key={i}>
          <BookOpen {...ICON} />
          <span>
            <span className={styles.course}>{course.title}</span>
            <span className={styles.muted}>{courseMeta(course)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/**
 * Заказ покупателя (18.12.2026): слева курсы и пояснение, справа деньги и кнопки оплаты. От 760 px
 * ширины списка — в две колонки, уже — друг под другом. Один курс — он и есть заголовок (23.12):
 * дата и номер заказа ученику почти не нужны, они мелко внизу.
 */
export function CabinetOrder({ order }: { order: OrderView }) {
  const single = order.courses.length === 1 ? order.courses[0] : null
  const placed = `Заказ от ${order.date}`
  return (
    <li className={styles.order}>
      <div className={styles.head}>
        <div className={styles.name}>
          <h2 className={styles.title}>{single ? single.title : placed}</h2>
          {single && <p className={styles.when}>{courseMeta(single)}</p>}
        </div>
        <span className={`${styles.state} ${order.state === 'paid' ? styles.paid : ''}`}>
          {order.stateLabel}
        </span>
      </div>
      <div className={styles.body}>
        <div className={styles.about}>
          {!single && <Courses courses={order.courses} />}
          {order.hint && <p className={styles.hint}>{order.hint}</p>}
          {order.bonus && (
            <p className={styles.bonus}>
              <BonusIcon />
              Бонусы за заказ: {formatKzt(order.bonus.amount)}, действуют до {order.bonus.until}
            </p>
          )}
          {order.change && (
            <p className={styles.change}>
              <Link href={`/cabinet/help?about=transfer&order=${order.id}`}>
                Перенести на другую дату
              </Link>
              <Link href={`/cabinet/help?about=refund&order=${order.id}`}>Отказаться от курса</Link>
            </p>
          )}
          <p className={styles.number}>
            {single ? `${placed}, № ${order.number}` : `№ ${order.number}`}
          </p>
        </div>
        <Money order={order} />
      </div>
    </li>
  )
}
