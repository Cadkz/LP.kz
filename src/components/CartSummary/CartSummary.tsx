import type { ReactNode } from 'react'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import { formatKzt } from '@/lib/format'
import { BonusIcon } from '../BonusIcon/BonusIcon'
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
  /** Счёт PDF организации выдаётся сразу. */
  invoiceReady: boolean
  /** Выбрана бронь: что будет, если передумать; иначе null. */
  booking: string | null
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
  if (method === 'kaspi-credit')
    return 'Дальше менеджер выставит счёт на рассрочку в Kaspi.kz — оформите её в приложении.'
  return 'Дальше менеджер позвонит в течение рабочего дня и пришлёт счёт.'
}

const courseWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'курс'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? 'курса'
      : 'курсов'

/** Кнопка называет действие выбранного способа оплаты (аудит 15.12.2026). */
function buttonText({ method, payNow, cardOnline, invoiceReady, booking }: Props, paid: boolean) {
  if (!paid) return 'Отправить заявку'
  if (payNow <= 0) return 'Оформить заказ'
  if (method === 'card' && cardOnline)
    return `${booking ? 'Забронировать за' : 'Оплатить'} ${formatKzt(payNow)}`
  if (method === 'kaspi') return 'Получить счёт в Kaspi.kz'
  if (method === 'kaspi-credit') return 'Оформить рассрочку'
  if (method === 'invoice' && invoiceReady) return 'Получить счёт на оплату'
  return 'Оформить заказ'
}

/** Главная строка итога: сколько платить сейчас (или в месяц по рассрочке, или после звонка). */
function headline(props: Props) {
  const { payNow, afterConfirm, rest, method, monthly } = props
  if (method === 'kaspi-credit' && monthly)
    return { label: 'Рассрочка Kaspi', value: `от ${formatKzt(monthly)}/мес.` }
  if (payNow > 0) return { label: 'К оплате сейчас', value: formatKzt(payNow) }
  if (afterConfirm > 0) return { label: 'После звонка менеджера', value: formatKzt(afterConfirm) }
  return rest > 0 ? null : { label: 'К оплате сейчас', value: 'ничего' }
}

/**
 * Итог заказа (аудит 15.12.2026): сколько стоит обучение → что останется до старта → «К оплате
 * сейчас» крупно, под ней условия брони; согласие и кнопка с названием действия; ниже — что
 * будет дальше, бонусы и кому позвонить. Бонусы — не деньги к возврату, поэтому после кнопки.
 */
export function CartSummary(props: Props) {
  const { count, payNow, afterConfirm, rest, waiting, method, monthly, bonus, discount } = props
  const { cardOnline, booking, busy, error, seller, phone, whatsappHref, consent, promo } = props
  const total = payNow + afterConfirm + rest
  const paid = payNow + afterConfirm > 0
  const main = headline(props)
  const credit = method === 'kaspi-credit' && monthly
  const rows = [
    // Платят сразу всё — «Стоимость» повторила бы строку «К оплате сейчас».
    paid && (credit || discount > 0 || total !== payNow)
      ? { label: 'Стоимость обучения', value: formatKzt(total + discount) }
      : null,
    discount > 0 ? { label: 'Скидка организации', value: `−${formatKzt(discount)}` } : null,
    !credit && rest > 0 ? { label: 'Остаток до старта', value: formatKzt(rest) } : null,
    !credit && payNow > 0 && afterConfirm > 0
      ? { label: 'После звонка менеджера', value: formatKzt(afterConfirm) }
      : null,
    waiting > 0 ? { label: 'Без оплаты', value: `${waiting} ${courseWord(waiting)}` } : null,
  ].filter((row) => row !== null)
  return (
    <aside className={styles.box} aria-labelledby="cart-total">
      <h2 id="cart-total" className={styles.title}>
        Ваш заказ: {count} {courseWord(count)}
      </h2>
      <dl className={styles.list}>
        {rows.map((row) => (
          <div key={row.label} className={styles.row}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
        {main && (
          <div className={styles.total}>
            <dt>{main.label}</dt>
            <dd>{main.value}</dd>
          </div>
        )}
      </dl>
      {booking && <p className={styles.booking}>Бронь входит в стоимость курса. {booking}.</p>}
      {promo}
      {consent}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Button type="submit" block className={styles.submit} disabled={busy}>
        {busy ? 'Оформляю…' : buttonText(props, paid)}
      </Button>
      <p className={styles.next}>{nextText(method, payNow, paid, cardOnline)}</p>
      {bonus > 0 && (
        <p className={styles.bonus}>
          <strong>
            <BonusIcon />+{formatKzt(bonus)} бонусами
          </strong>
          <span>
            Начислим после полной оплаты. 1 бонус = 1 ₸, действуют 12 месяцев — на следующие курсы.
          </span>
        </p>
      )}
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
