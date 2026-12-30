import { formatKzt } from '@/lib/format'
import { ButtonLink } from '../Button/Button'
import styles from './CompanyPrice.module.css'

/**
 * «Сколько стоит» на странице «Компаниям»: своя группа — считает менеджер, пара человек — места в
 * ближайших группах по цене расписания. Скидка организации — та же, что в корзине.
 */
export function CompanyPrice({ seatFrom }: { seatFrom: number | null }) {
  return (
    <section className={styles.section} aria-labelledby="company-price">
      <h2 id="company-price" className={styles.title}>
        Сколько стоит
      </h2>
      <div className={styles.card}>
        <h3 className={styles.name}>Своя группа — от 5 человек</h3>
        <p className={styles.text}>
          Цена зависит от программы, формата и числа людей. Её посчитает менеджер.
        </p>
        <ButtonLink href="#request" variant="accent">
          Узнать стоимость
        </ButtonLink>
      </div>
      <div className={styles.card}>
        <h3 className={styles.name}>Меньше пяти человек — места в обычных группах</h3>
        {seatFrom && (
          <p className={styles.price}>
            от {formatKzt(seatFrom)} <span className={styles.each}>за человека</span>
          </p>
        )}
        <p className={styles.text}>
          Организациям — скидка вместо бонусов, её видно в корзине. Оплата по счёту или картой.
        </p>
        <ButtonLink href="/schedule" variant="outline">
          Выбрать группу
        </ButtonLink>
      </div>
    </section>
  )
}
