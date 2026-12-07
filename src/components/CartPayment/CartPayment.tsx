import { bookingFee, installmentPlan, type PayMode } from '@/domain/cart.mjs'
import type { CartLine } from '@/lib/cartPreview'
import { formatKzt } from '@/lib/format'
import { OrderSection } from '../OrderSection/OrderSection'
import styles from './CartPayment.module.css'

export type CartMethod = 'card' | 'kaspi' | 'kaspi-credit' | 'invoice'

type Props = {
  /** Курсы, за которые платят (сразу или после подтверждения). */
  lines: CartLine[]
  seats: Record<string, number>
  modes: Record<string, PayMode>
  buyerType: 'person' | 'company'
  value: CartMethod
  onChange: (method: CartMethod) => void
  payNow: number
}

const LABELS: Record<CartMethod, string> = {
  card: 'Картой онлайн',
  kaspi: 'Kaspi.kz — счёт на ваш номер',
  'kaspi-credit': 'Рассрочка Kaspi',
  invoice: 'Счёт на оплату',
}

/** Способы оплаты корзины: физлицу — картой, Kaspi, рассрочка Kaspi (если есть у курсов); организации — счёт, картой. */
export function cartMethods(buyerType: 'person' | 'company', lines: CartLine[]): CartMethod[] {
  if (buyerType === 'company') return ['invoice', 'card']
  return lines.some((line) => line.installment)
    ? ['card', 'kaspi', 'kaspi-credit']
    : ['card', 'kaspi']
}

/** Рассрочка по курсам: у кого есть — срок и платёж, у кого нет — почему. */
function Installments({
  lines,
  seats,
  modes,
}: {
  lines: CartLine[]
  seats: Record<string, number>
  modes: Record<string, PayMode>
}) {
  return (
    <ul className={styles.plans}>
      {lines.map((line) => {
        if (!line.price) return null
        const fee = bookingFee(line.price)
        if (modes[line.key] === 'booking' && fee)
          return (
            <li key={line.key}>
              {line.title} — бронь {formatKzt(fee * (seats[line.key] ?? 1))} оплачивается сразу
            </li>
          )
        if (!line.installment)
          return (
            <li key={line.key}>{line.title} — без рассрочки (дешевле 150 000 ₸), оплата целиком</li>
          )
        const plan = installmentPlan(line.price, seats[line.key] ?? 1, line.installment)
        return (
          <li key={line.key}>
            {line.title} — {plan.months} мес. по {formatKzt(plan.monthly)}
            {plan.markup > 0 ? `, всего ${formatKzt(plan.total)}` : ', без переплаты'}
          </li>
        )
      })}
    </ul>
  )
}

function hint(method: CartMethod, payNow: number) {
  switch (method) {
    case 'card':
      return payNow > 0
        ? `Visa, Mastercard через Halyk. Сейчас — ${formatKzt(payNow)} за курсы «Оплата сразу», за остальные пришлём ссылку после подтверждения.`
        : 'Visa, Mastercard через Halyk. Ссылку на оплату пришлём после подтверждения мест.'
    case 'kaspi':
      return 'Выставим счёт на ваш номер в Kaspi.kz — оплатите в приложении. Место закрепим после оплаты.'
    case 'kaspi-credit':
      return 'Выставим счёт на рассрочку на ваш номер в Kaspi.kz — оформите в приложении.'
    default:
      return payNow > 0
        ? 'Счёт PDF на курсы «Оплата сразу» — сразу после оформления и на почту, на остальные — после подтверждения.'
        : 'Счёт пришлём на почту после подтверждения мест.'
  }
}

/** Способ оплаты: одна на весь заказ. Резерв и заявки сюда не входят — за них не платят. */
export function CartPayment({ lines, seats, modes, buyerType, value, onChange, payNow }: Props) {
  if (lines.length === 0) return null
  const methods = cartMethods(buyerType, lines)
  return (
    <OrderSection title="Способ оплаты">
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
            <span className={styles.text}>
              <span className={styles.label}>{LABELS[method]}</span>
              <span className={styles.hint}>{hint(method, payNow)}</span>
              {method === 'kaspi-credit' && value === method && (
                <Installments lines={lines} seats={seats} modes={modes} />
              )}
            </span>
          </label>
        ))}
      </div>
    </OrderSection>
  )
}
