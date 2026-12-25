import { installmentPlan } from '@/domain/cart.mjs'
import { type CartMethod, cartMethods } from '@/domain/cartOrder.mjs'
import type { CartLine } from '@/lib/cart'
import { formatKzt } from '@/lib/format'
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
  /** Когда придёт счёт Kaspi — день и час по часам работы центра (аудит 25.12.2026, № 31). */
  invoiceAt: string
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

function hint(
  method: CartMethod,
  cardOnline: boolean,
  invoiceReady: boolean,
  now: boolean,
  invoiceAt: string,
) {
  switch (method) {
    case 'card':
      return cardOnline && now
        ? 'Visa или Mastercard любого банка: Halyk, Kaspi Gold, Freedom и других. Карту вводите на защищённой странице Halyk Bank.'
        : 'Visa или Mastercard любого банка: Halyk, Kaspi Gold, Freedom и других — на защищённой странице Halyk Bank. Ссылку на оплату пришлёт менеджер.'
    case 'kaspi':
      return `Счёт придёт на ваш номер ${invoiceAt} — оплатите в приложении Kaspi.kz. Место закрепим после оплаты.`
    case 'kaspi-credit':
      return `Счёт на рассрочку придёт на ваш номер ${invoiceAt} — оформите в приложении Kaspi.kz. Бонусов за рассрочку нет.`
    default:
      return now && invoiceReady
        ? 'Счёт PDF — сразу после оформления и на почту. Место закрепим после оплаты.'
        : 'Счёт придёт на почту, когда подтвердим места.'
  }
}

/**
 * Как оплатить: способ, один на весь заказ. Резерв и заявки сюда не входят — за них не платят. «Вся
 * сумма или бронь» — раньше, сразу под курсом (CartItems).
 */
export function CartPayment({
  lines,
  seats,
  buyerType,
  value,
  onChange,
  payNow,
  invoiceAt,
  cardOnline,
  invoiceReady,
  error,
  step,
}: Props) {
  if (lines.length === 0) return null
  const methods = cartMethods(buyerType, lines)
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
                {hint(method, cardOnline, invoiceReady, payNow > 0, invoiceAt)}
              </span>
              {method === 'kaspi-credit' && value === method && (
                <Installments lines={lines} seats={seats} />
              )}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </OrderSection>
  )
}
