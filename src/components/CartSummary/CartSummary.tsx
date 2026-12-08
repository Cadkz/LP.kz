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

/** Итог корзины: сколько платить сейчас, сколько после подтверждения, что без оплаты; кнопка. */
export function CartSummary({
  count,
  payNow,
  afterConfirm,
  rest,
  waiting,
  method,
  monthly,
  bonus,
  discount,
  cardOnline,
  busy,
  error,
  seller,
  phone,
  whatsappHref,
}: Props) {
  const paid = payNow + afterConfirm > 0
  return (
    <aside className={styles.box} aria-labelledby="cart-total">
      <h2 id="cart-total" className={styles.title}>
        Итого: {count} {courseWord(count)}
      </h2>
      <dl className={styles.list}>
        {payNow > 0 && (
          <div className={styles.row}>
            <dt>Оплатить сейчас</dt>
            <dd className={styles.strong}>{formatKzt(payNow)}</dd>
          </div>
        )}
        {afterConfirm > 0 && (
          <div className={styles.row}>
            <dt>После подтверждения менеджера</dt>
            <dd>{formatKzt(afterConfirm)}</dd>
          </div>
        )}
        {rest > 0 && (
          <div className={styles.row}>
            <dt>Остаток по броням — до старта</dt>
            <dd>{formatKzt(rest)}</dd>
          </div>
        )}
        {waiting > 0 && (
          <div className={styles.row}>
            <dt>Резерв и заявки</dt>
            <dd>без оплаты</dd>
          </div>
        )}
        {paid && (
          <div className={`${styles.row} ${styles.total}`}>
            <dt>Всего по заказу</dt>
            <dd>{formatKzt(payNow + afterConfirm + rest)}</dd>
          </div>
        )}
        {monthly && (
          <div className={styles.row}>
            <dt>В рассрочку Kaspi</dt>
            <dd>от {formatKzt(monthly)}/мес</dd>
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
        <p className={styles.bonusNote}>
          Бонусы организациям начислить не можем — поэтому сразу скидка на эту сумму, уже в цене.
        </p>
      )}
      {bonus > 0 && (
        <p className={styles.bonusNote}>
          Начислим после полной оплаты. 1 бонус = 1 ₸, действуют 12 месяцев — можно оплатить
          следующий курс и целиком.
        </p>
      )}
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
