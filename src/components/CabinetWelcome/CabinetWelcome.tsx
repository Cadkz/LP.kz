import type { LaunchItem } from '@/lib/catalog'
import { ButtonLink } from '../Button/Button'
import { LaunchList } from '../LaunchList/LaunchList'
import styles from './CabinetWelcome.module.css'

type Props = {
  launches: LaunchItem[]
  /** Курсов ещё нет; иначе — прошедшие курсы есть, предлагаем следующий. */
  newcomer: boolean
  orders: boolean
  /** Среди заказов есть те, по которым ещё ждём оплату. */
  waiting: boolean
  whatsapp: string | null
}

/** Что делать, когда впереди нет занятий: ближайшие группы, помощь с выбором, «уже учились у нас». */
export function CabinetWelcome({ launches, newcomer, orders, waiting, whatsapp }: Props) {
  return (
    <div className={styles.blocks}>
      {newcomer && (
        <section className={styles.card} aria-labelledby="mine">
          <h2 id="mine" className={styles.heading}>
            {waiting
              ? 'Курс появится после оплаты'
              : orders
                ? 'Действующих курсов нет'
                : 'Уже учились или записаны у нас?'}
          </h2>
          <p>
            {waiting
              ? 'Заказ мы получили. Курс откроется здесь сам, когда придёт оплата.'
              : orders
                ? 'Прежние заказы и возвраты — в «Моих заказах». Хотите учиться — выберите группу ниже.'
                : 'Здесь пока нет курсов на вашу почту. Если вы записаны с другой почты, вас записал работодатель или вы учились раньше — найдём.'}
          </p>
          <div className={styles.actions}>
            {orders && <ButtonLink href="/cabinet/orders">Мои заказы</ButtonLink>}
            <ButtonLink href="/cabinet/help" variant="outline">
              Не вижу свой курс
            </ButtonLink>
          </div>
        </section>
      )}
      {launches.length > 0 && (
        <section aria-labelledby="next">
          <h2 id="next" className={styles.heading}>
            {newcomer ? 'Ближайшие группы' : 'Что изучить дальше'}
          </h2>
          <LaunchList launches={launches} zone />
        </section>
      )}
      <section className={styles.card} aria-labelledby="choose">
        <h2 id="choose" className={styles.heading}>
          Поможем выбрать курс
        </h2>
        <p>Расскажите, с чем работаете, — подскажем программу и удобную группу.</p>
        <div className={styles.actions}>
          <ButtonLink href="/courses">Все курсы</ButtonLink>
          {whatsapp && (
            <ButtonLink href={whatsapp} variant="outline" external>
              Написать в WhatsApp
            </ButtonLink>
          )}
        </div>
      </section>
    </div>
  )
}
