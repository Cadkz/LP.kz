import { formatKzt } from '@/lib/format'
import { Button } from '../Button/Button'
import type { CartMethod } from '../CartPayment/CartPayment'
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
  /** Показ: кнопка не отправляет заказ, а говорит об этом. */
  preview: boolean
  notice: string | null
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
}

/** Что произойдёт после нажатия — одной фразой, чтобы не было страшно нажимать. */
function nextText(method: CartMethod, payNow: number, paid: boolean) {
  if (!paid)
    return 'Дальше менеджер позвонит в течение рабочего дня. Платить сейчас ничего не нужно.'
  if (method === 'card' && payNow > 0)
    return 'Дальше откроется страница Halyk Bank для оплаты. После оплаты придёт письмо, менеджер позвонит.'
  return 'Дальше менеджер позвонит в течение рабочего дня и пришлёт счёт.'
}

const courseWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'курс'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? 'курса'
      : 'курсов'

function buttonText(method: CartMethod, payNow: number, paid: boolean) {
  if (!paid) return 'Отправить заявку'
  if (method === 'card' && payNow > 0) return `Оформить и оплатить ${formatKzt(payNow)}`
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
  preview,
  notice,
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
      </dl>
      <Button type="submit" block className={styles.submit}>
        {buttonText(method, payNow, paid)}
      </Button>
      <p className={styles.next}>{nextText(method, payNow, paid)}</p>
      {notice && (
        <p className={styles.notice} role="status">
          {notice}
        </p>
      )}
      {!notice && preview && <p className={styles.note}>Это показ корзины: заказ не отправится.</p>}
      <CartTrust method={method} seller={seller} phone={phone} whatsappHref={whatsappHref} />
    </aside>
  )
}
