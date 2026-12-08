import { installmentPlan, type PayMode } from '@/domain/cart.mjs'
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
  modes: Record<string, PayMode>
  buyerType: 'person' | 'company'
  value: CartMethod
  onChange: (method: CartMethod) => void
  payNow: number
  /** Бонусы при оплате не в рассрочку (решение 08.12); 0 — бонусов у курсов нет. */
  bonus: number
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

/** Строка рассрочки по курсу: бронь сразу + остаток, или вся сумма, или почему рассрочки нет. */
function planText(line: CartLine, count: number, mode: PayMode) {
  if (!line.price) return null
  const fee = mode === 'booking' ? line.bookingFee : null
  const paid = fee ? fee * count : 0
  const head = fee ? `бронь ${formatKzt(paid)} сразу, остаток ` : ''
  if (!line.installment)
    return `${line.title} — ${head}без рассрочки${fee ? '' : ', оплата целиком'}`
  const plan = installmentPlan(line.price, count, line.installment, paid)
  const tail = fee ? '' : `, всего ${formatKzt(plan.total)}`
  return `${line.title} — ${head}${plan.months} мес. по ${formatKzt(plan.monthly)}${tail}`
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
        const text = planText(line, seats[line.key] ?? 1, modes[line.key] ?? 'full')
        return text ? <li key={line.key}>{text}</li> : null
      })}
    </ul>
  )
}

function hint(method: CartMethod, payNow: number, cardOnline: boolean, invoiceReady: boolean) {
  switch (method) {
    case 'card':
      if (!cardOnline)
        return 'Картой любого банка (Visa, Mastercard) на защищённой странице Halyk Bank. Ссылку на оплату пришлёт менеджер — обычно в течение рабочего дня.'
      return payNow > 0
        ? `Картой любого банка (Visa, Mastercard) на защищённой странице Halyk Bank. Сейчас — ${formatKzt(payNow)} за курсы «Можно оплатить сейчас», за остальные пришлём ссылку после подтверждения.`
        : 'Картой любого банка (Visa, Mastercard) на защищённой странице Halyk Bank. Ссылку на оплату пришлём после подтверждения мест.'
    case 'kaspi':
      return 'Выставим счёт на ваш номер в Kaspi.kz — оплатите в приложении. Место закрепим после оплаты.'
    case 'kaspi-credit':
      return 'Выставим счёт на рассрочку на ваш номер в Kaspi.kz — оформите в приложении. В месяц — цена курса, делённая на срок. Бонусов за рассрочку нет.'
    default:
      return payNow > 0 && invoiceReady
        ? 'Счёт PDF на курсы «Можно оплатить сейчас» — сразу после оформления и на почту, на остальные — после подтверждения.'
        : 'Счёт пришлём на почту после подтверждения мест.'
  }
}

/** Способ оплаты: одна на весь заказ. Резерв и заявки сюда не входят — за них не платят. */
export function CartPayment({
  lines,
  seats,
  modes,
  buyerType,
  value,
  onChange,
  payNow,
  bonus,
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
              <span className={styles.label}>
                {LABELS[method]}
                {bonus > 0 && method !== 'kaspi-credit' && method !== 'none' && (
                  <span className={styles.bonus}>+{formatKzt(bonus)} бонусами</span>
                )}
              </span>
              <PayMarks
                method={method}
                months={lines.find((line) => line.installment)?.installment?.months}
              />
              <span className={styles.hint}>{hint(method, payNow, cardOnline, invoiceReady)}</span>
              {method === 'kaspi-credit' && value === method && (
                <Installments lines={lines} seats={seats} modes={modes} />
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
