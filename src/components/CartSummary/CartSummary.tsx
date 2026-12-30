import type { ReactNode } from 'react'
import { type WaitingKind, waitingText } from '@/domain/cart.mjs'
import type { CartMethod } from '@/domain/cartOrder.mjs'
import { IIN_NOTE } from '@/domain/invoiceTime.mjs'
import { cartAction } from '@/lib/cartAction'
import { formatKzt } from '@/lib/format'
import { BonusIcon } from '../BonusIcon/BonusIcon'
import { Button } from '../Button/Button'
import { CartTrust } from '../CartTrust/CartTrust'
import { RefundTerms } from '../RefundTerms/RefundTerms'
import styles from './CartSummary.module.css'

type Props = {
  count: number
  payNow: number
  afterConfirm: number
  /** Остаток по броням — до начала курсов. */
  rest: number
  /** Когда придёт счёт Kaspi: «сегодня до 18:00». */
  invoiceAt: string
  /** Курсы без оплаты: резерв, заявка, запись — что будет дальше, у каждых своё. */
  waiting: WaitingKind[]
  waitingCount: number
  /** Почта необязательна — подтверждение по ней не обещаем. */
  emailOptional: boolean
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
  /** Выбрана бронь. */
  booking: boolean
  busy: boolean
  /** Ошибка отправки — у кнопки, чтобы её увидели. */
  error: string | null
  seller: string
  phone: { label: string; href: string } | null
  whatsappHref: string | null
  /** Галочка согласия с офертой — прямо над кнопкой (аудит 14.12). */
  consent: ReactNode
  /** «Вы уже оформили этот курс» — рядом с кнопкой; нечего сказать — null. */
  same: ReactNode
  /** Что вернём, если передумают (refundTerms); платить не за что — пусто. */
  refund: string[]
  /** Поле промокода (GROWTH 7) — над согласием. */
  promo?: ReactNode
}

/** Что произойдёт после нажатия — одной фразой, чтобы не было страшно нажимать. */
function nextText(props: Props, paid: boolean) {
  const { method, payNow, cardOnline, invoiceReady, invoiceAt, waiting } = props
  if (!paid) return `Платить сейчас ничего не нужно. ${waitingText(waiting)}`
  if (method === 'card' && payNow > 0 && cardOnline)
    return 'Дальше откроется страница Halyk Bank. После оплаты придёт письмо, потом позвонит менеджер.'
  if (method === 'card')
    return 'Менеджер позвонит в течение рабочего дня и пришлёт ссылку на оплату картой.'
  if (method === 'kaspi-credit')
    return `Счёт на рассрочку придёт в Kaspi.kz ${invoiceAt} — оформите её в приложении. ${IIN_NOTE}`
  if (method === 'kaspi')
    return `Счёт придёт в Kaspi.kz ${invoiceAt}. ${IIN_NOTE} Место закрепим после оплаты.`
  return payNow > 0 && invoiceReady
    ? 'Счёт откроется сразу и придёт на почту. Место закрепим после оплаты.'
    : 'Счёт придёт на почту, когда подтвердим места.'
}

const courseWord = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'курс'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? 'курса'
      : 'курсов'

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
 * Итог заказа (аудит 15.12.2026): сколько стоит обучение → «К оплате сейчас» крупно; остаток и
 * условия брони — один раз, в «Сколько оплатить сейчас» (аудит 28.12.2026, № 12); согласие и кнопка с названием действия; ниже — что
 * будет дальше, бонусы и кому позвонить. Бонусы — не деньги к возврату, поэтому после кнопки.
 */
export function CartSummary(props: Props) {
  const { count, payNow, afterConfirm, rest, waitingCount } = props
  const { method, monthly, bonus, discount } = props
  const {
    cardOnline,
    invoiceReady,
    booking,
    busy,
    error,
    seller,
    phone,
    whatsappHref,
    same,
    refund,
    consent,
    promo,
  } = props
  const total = payNow + afterConfirm + rest
  const paid = payNow + afterConfirm > 0
  const main = paid ? headline(props) : null
  const action = cartAction({
    method,
    paid,
    payNow,
    cardOnline,
    invoiceReady,
    booking,
  })
  const credit = method === 'kaspi-credit' && monthly
  const rows = [
    // Платят сразу всё — «Стоимость» повторила бы строку «К оплате сейчас».
    paid && (credit || discount > 0 || total !== payNow)
      ? { label: 'Стоимость обучения', value: formatKzt(total + discount) }
      : null,
    discount > 0 ? { label: 'Скидка организации', value: `−${formatKzt(discount)}` } : null,
    !credit && payNow > 0 && afterConfirm > 0
      ? { label: 'После звонка менеджера', value: formatKzt(afterConfirm) }
      : null,
    paid && waitingCount > 0
      ? { label: 'Без оплаты', value: `${waitingCount} ${courseWord(waitingCount)}` }
      : null,
  ].filter((row) => row !== null)
  return (
    <aside className={styles.box} aria-labelledby="cart-total">
      <h2 id="cart-total" className={styles.title}>
        {paid ? 'Ваш заказ' : 'Ваша заявка'}: {count} {courseWord(count)}
      </h2>
      {(main || rows.length > 0) && (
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
      )}
      {promo}
      <div className={styles.same} role="status">
        {same}
      </div>
      <RefundTerms terms={refund} />
      {consent}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Button type="submit" block className={styles.submit} disabled={busy}>
        {busy
          ? paid
            ? 'Оформляю…'
            : 'Отправляю…'
          : action.sum
            ? `${action.long} ${formatKzt(payNow)}`
            : action.long}
      </Button>
      <p className={styles.next}>{nextText(props, paid)}</p>
      {bonus > 0 && (
        <p className={styles.bonus}>
          <strong>
            <BonusIcon />+{formatKzt(bonus)} бонусами
          </strong>
          <span>
            Начислим после полной оплаты. 1 бонус = 1 ₸. Потратьте их на следующие курсы в течение
            12 месяцев.
          </span>
        </p>
      )}
      <CartTrust
        method={method}
        cardOnline={cardOnline}
        emailOptional={props.emailOptional}
        seller={seller}
        phone={phone}
        whatsappHref={whatsappHref}
      />
    </aside>
  )
}
