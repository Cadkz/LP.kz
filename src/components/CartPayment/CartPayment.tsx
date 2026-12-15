import { installmentPlan, type PayMode } from '@/domain/cart.mjs'
import { type CartMethod, cartMethods } from '@/domain/cartOrder.mjs'
import type { CartLine } from '@/lib/cart'
import { formatKzt } from '@/lib/format'
import { CartPayMode } from '../CartPayMode/CartPayMode'
import { OrderSection } from '../OrderSection/OrderSection'
import { PayIcon, PayMarks } from '../PayMarks/PayMarks'
import styles from './CartPayment.module.css'

export type { CartMethod }

type Props = {
  /** Курсы, за которые платят (сразу или после подтверждения). */
  lines: CartLine[]
  seats: Record<string, number>
  buyerType: 'person' | 'company'
  value: CartMethod
  onChange: (method: CartMethod) => void
  payNow: number
  /** Вся сумма или бронь — один выбор на заказ (14.12); canBook — можно ли бронь сейчас. */
  payMode: PayMode
  canBook: boolean
  cancelDays: number
  /** До старта хватает дней, чтобы вернуть бронь. */
  refundable: boolean
  onPayMode: (mode: PayMode) => void
  /** Оплата картой на сайте подключена (этап 5); нет — ссылку пришлёт менеджер. */
  cardOnline: boolean
  /** Счёт PDF выдаётся сразу (реквизиты подтверждены или тестовая копия). */
  invoiceReady: boolean
  error?: string
  step?: number
}

const LABELS: Record<CartMethod, string> = {
  card: 'Картой онлайн',
  kaspi: 'Kaspi.kz — счёт на ваш номер',
  'kaspi-credit': 'Рассрочка Kaspi',
  invoice: 'Счёт на оплату',
  none: 'Без оплаты',
}

/** Строка рассрочки по курсу: срок и платёж в месяц, или что рассрочки у курса нет. */
function planText(line: CartLine, count: number) {
  if (!line.price) return null
  if (!line.installment) return `${line.title} — без рассрочки, оплата целиком`
  const plan = installmentPlan(line.price, count, line.installment)
  return `${line.title} — ${plan.months} мес. по ${formatKzt(plan.monthly)}, всего ${formatKzt(plan.total)}`
}

/** Рассрочка по курсам: у кого есть — срок и платёж, у кого нет — почему. */
function Installments({ lines, seats }: { lines: CartLine[]; seats: Record<string, number> }) {
  return (
    <ul className={styles.plans}>
      {lines.map((line) => {
        const text = planText(line, seats[line.key] ?? 1)
        return text ? <li key={line.key}>{text}</li> : null
      })}
    </ul>
  )
}

function hint(method: CartMethod, cardOnline: boolean, invoiceReady: boolean, now: boolean) {
  switch (method) {
    case 'card':
      return cardOnline && now
        ? 'Visa или Mastercard любого банка: Halyk, Kaspi Gold, Freedom и других. Карту вводите на защищённой странице Halyk Bank.'
        : 'Visa или Mastercard любого банка: Halyk, Kaspi Gold, Freedom и других — на защищённой странице Halyk Bank. Ссылку на оплату пришлёт менеджер.'
    case 'kaspi':
      return 'Выставим счёт на ваш номер в Kaspi.kz — оплатите в приложении. Место закрепим после оплаты.'
    case 'kaspi-credit':
      return 'Выставим счёт на рассрочку на ваш номер в Kaspi.kz — оформите в приложении. Бонусов за рассрочку нет.'
    default:
      return now && invoiceReady
        ? 'Счёт PDF — сразу после оформления и на почту. Место закрепим после оплаты.'
        : 'Счёт пришлём на почту после подтверждения мест.'
  }
}

/**
 * Как оплатить: способ (один на весь заказ), под ним — всю сумму или только бронь. Резерв и
 * заявки сюда не входят — за них не платят.
 */
export function CartPayment({
  lines,
  seats,
  buyerType,
  value,
  onChange,
  payNow,
  payMode,
  canBook,
  cancelDays,
  refundable,
  onPayMode,
  cardOnline,
  invoiceReady,
  error,
  step,
}: Props) {
  if (lines.length === 0) return null
  const methods = cartMethods(buyerType, lines)
  const count = (line: CartLine) => seats[line.key] ?? 1
  const full = lines.reduce((sum, line) => sum + (line.price ?? 0) * count(line), 0)
  const booking = lines.reduce(
    (sum, line) => sum + (line.bookingFee ?? line.price ?? 0) * count(line),
    0,
  )
  return (
    <OrderSection title="Как оплатить" step={step}>
      <div className={styles.list} role="radiogroup" aria-label="Способ оплаты">
        {methods.map((method) => (
          <label key={method} className={styles.option}>
            <input
              type="radio"
              name="payment"
              value={method}
              checked={value === method}
              onChange={() => onChange(method)}
              className={styles.radio}
            />
            <PayIcon method={method} />
            <span className={styles.text}>
              <span className={styles.label}>{LABELS[method]}</span>
              <PayMarks
                method={method}
                months={lines.find((line) => line.installment)?.installment?.months}
              />
              <span className={styles.hint}>
                {hint(method, cardOnline, invoiceReady, payNow > 0)}
              </span>
              {method === 'kaspi-credit' && value === method && (
                <Installments lines={lines} seats={seats} />
              )}
            </span>
          </label>
        ))}
      </div>
      {canBook && booking < full && (
        <CartPayMode
          value={payMode}
          full={full}
          booking={booking}
          cancelDays={cancelDays}
          refundable={refundable}
          onChange={onPayMode}
        />
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </OrderSection>
  )
}
