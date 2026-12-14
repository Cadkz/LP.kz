import type { ReactNode } from 'react'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import { formatKzt } from '@/lib/format'
import { Button } from '../Button/Button'
import { CartTrust } from '../CartTrust/CartTrust'
import styles from './CartSummary.module.css'

type Props = {
  count: number
  payNow: number
  afterConfirm: number
  /** Остаток по броням — до начала курсов. */
  rest: number
  waiting: number
  method: CartMethod
  /** Платёж в месяц по всей рассрочке, если выбрана. */
  monthly: number | null
  /** Бонусы на следующие курсы (оплата без рассрочки, решение 08.12). */
  bonus: number
  /** Скидка организации вместо бонусов (уже вычтена из сумм). */
  discount: number
  /** Оплата картой на сайте подключена (этап 5). */
  cardOnline: boolean
  busy: boolean
  /** Ошибка отправки — у кнопки, чтобы её увидели. */
  error: string | null
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
  /** Галочка согласия с офертой — прямо над кнопкой (аудит 14.12). */
  consent: ReactNode
  /** Поле промокода (GROWTH 7) — над согласием. */
  promo?: ReactNode
}

/** Что произойдёт после нажатия — одной фразой, чтобы не было страшно нажимать. */
function nextText(method: CartMethod, payNow: number, paid: boolean, cardOnline: boolean) {
  if (!paid)
    return 'Дальше менеджер позвонит в течение рабочего дня. Платить сейчас ничего не нужно.'
  if (method === 'card' && payNow > 0 && cardOnline)
    return 'Дальше откроется страница Halyk Bank для оплаты. После оплаты придёт письмо, менеджер позвонит.'
  if (method === 'card')
    return 'Дальше менеджер позвонит в течение рабочего дня и пришлёт ссылку на оплату картой.'
  return 'Дальше менеджер позвонит в течение рабочего дня и пришлёт счёт.'
}

const courseWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'курс'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? 'курса'
      : 'курсов'

function buttonText(method: CartMethod, payNow: number, paid: boolean, cardOnline: boolean) {
  if (!paid) return 'Отправить заявку'
  if (method === 'card' && payNow > 0 && cardOnline)
    return `Оформить и оплатить ${formatKzt(payNow)}`
  return 'Оформить заказ'
}

/** Главная строка итога: сколько платить сейчас (или в месяц по рассрочке, или после звонка). */
function headline(props: Props) {
  const { payNow, afterConfirm, rest, method, monthly } = props
  if (method === 'kaspi-credit' && monthly)
    return { label: 'Рассрочка Kaspi', value: `от ${formatKzt(monthly)}/мес` }
  if (payNow > 0) return { label: 'Сейчас к оплате', value: formatKzt(payNow) }
  if (afterConfirm > 0) return { label: 'После звонка менеджера', value: formatKzt(afterConfirm) }
  return rest > 0 ? null : { label: 'Сейчас к оплате', value: 'ничего' }
}

/**
 * Итог корзины (аудит 14.12 — короче): главная строка «Сейчас к оплате», под ней остаток до
 * старта, курсы без оплаты и бонусы; галочка согласия и кнопка; что будет дальше и кому позвонить.
 */
export function CartSummary(props: Props) {
  const { count, payNow, afterConfirm, rest, waiting, method, monthly, bonus, discount } = props
  const { cardOnline, busy, error, seller, phone, whatsappHref, consent, promo } = props
  const paid = payNow + afterConfirm > 0
  const main = headline(props)
  const credit = method === 'kaspi-credit' && monthly
  return (
    <aside className={styles.box} aria-labelledby="cart-total">
      <h2 id="cart-total" className={styles.title}>
        Итого: {count} {courseWord(count)}
      </h2>
      <dl className={styles.list}>
        {main && (
          <div className={`${styles.row} ${styles.total}`}>
            <dt>{main.label}</dt>
            <dd>{main.value}</dd>
          </div>
        )}
        {credit && (
          <div className={styles.row}>
            <dt>Сумма в рассрочку</dt>
            <dd>{formatKzt(payNow + afterConfirm + rest)}</dd>
          </div>
        )}
        {!credit && payNow > 0 && afterConfirm > 0 && (
          <div className={styles.row}>
            <dt>После звонка менеджера</dt>
            <dd>{formatKzt(afterConfirm)}</dd>
          </div>
        )}
        {!credit && rest > 0 && (
          <div className={styles.row}>
            <dt>Остаток до старта</dt>
            <dd>{formatKzt(rest)}</dd>
          </div>
        )}
        {waiting > 0 && (
          <div className={styles.row}>
            <dt>Без оплаты</dt>
            <dd>
              {waiting} {courseWord(waiting)}
            </dd>
          </div>
        )}
        {discount > 0 && (
          <div className={`${styles.row} ${styles.bonus}`}>
            <dt>Скидка организации</dt>
            <dd>−{formatKzt(discount)}</dd>
          </div>
        )}
        {bonus > 0 && (
          <div className={`${styles.row} ${styles.bonus}`}>
            <dt>Вернём бонусами</dt>
            <dd>+{formatKzt(bonus)}</dd>
          </div>
        )}
      </dl>
      {discount > 0 && (
        <p className={styles.bonusNote}>Скидка организациям уже в цене — вместо бонусов.</p>
      )}
      {bonus > 0 && (
        <p className={styles.bonusNote}>
          Начислим после полной оплаты: 1 бонус = 1 ₸, действуют 12 месяцев, ими можно оплатить
          следующий курс.
        </p>
      )}
      {promo}
      {consent}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Button type="submit" block className={styles.submit} disabled={busy}>
        {busy ? 'Оформляю…' : buttonText(method, payNow, paid, cardOnline)}
      </Button>
      <p className={styles.next}>{nextText(method, payNow, paid, cardOnline)}</p>
      <CartTrust
        method={method}
        cardOnline={cardOnline}
        seller={seller}
        phone={phone}
        whatsappHref={whatsappHref}
      />
    </aside>
  )
}
