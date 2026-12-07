import { CERTIFICATE_NOTE } from '@/domain/order.mjs'
import type { CartLine } from '@/lib/cartPreview'
import { CartListenerRow } from '../CartListenerRow/CartListenerRow'
import { OrderSection } from '../OrderSection/OrderSection'
import styles from './CartListeners.module.css'

export type Listener = { name: string; phone: string; email: string; self: boolean }

export const EMPTY_LISTENER: Listener = { name: '', phone: '', email: '', self: false }

type Props = {
  lines: CartLine[]
  seats: Record<string, number>
  values: Record<string, Listener[]>
  buyerType: 'person' | 'company'
  onChange: (key: string, index: number, patch: Partial<Listener>) => void
  step?: number
}

/** Люди, уже вписанные в других курсах: чтобы не набирать одного человека дважды. */
function known(values: Record<string, Listener[]>, skipKey: string, skipIndex: number) {
  const seen = new Map<string, Listener>()
  for (const [key, list] of Object.entries(values)) {
    list.forEach((item, index) => {
      if (key === skipKey && index === skipIndex) return
      if (!item.self && item.name.trim().length >= 5) seen.set(item.name.trim(), item)
    })
  }
  return [...seen.values()]
}

const seatsText = (n: number) =>
  n % 10 === 1 && n % 100 !== 11
    ? `${n} место`
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? `${n} места`
      : `${n} мест`

/**
 * Слушатели по курсам (решение 07.12): N мест — N строк. Каждый курс — своя рамка с шапкой
 * «Курс 1 из 2 · название · даты · места», внутри строки слушателей через черту, без карточек в
 * карточках (владелец 07.12: курсы сливались). Нужны только оплачиваемым курсам.
 */
export function CartListeners({ lines, seats, values, buyerType, onChange, step }: Props) {
  if (lines.length === 0) return null
  return (
    <OrderSection title="Кто будет учиться" step={step} note={CERTIFICATE_NOTE}>
      {lines.map((line, lineIndex) => {
        const count = seats[line.key] ?? 1
        return (
          <section key={line.key} className={styles.course} aria-label={line.title}>
            <header className={styles.head}>
              <span className={styles.overline}>
                Курс {lineIndex + 1} из {lines.length}
              </span>
              <span className={styles.courseTitle}>{line.title}</span>
              <span className={styles.meta}>
                {[line.period, seatsText(count)].filter(Boolean).join(' · ')}
              </span>
            </header>
            <div className={styles.rows}>
              {Array.from({ length: count }, (_, index) => (
                <CartListenerRow
                  // Номер места — ключ: строки добавляются и убираются только с конца.
                  // biome-ignore lint/suspicious/noArrayIndexKey: номер места не меняется местами
                  key={index}
                  id={`${line.key}.${index}`}
                  index={index}
                  value={values[line.key]?.[index] ?? EMPTY_LISTENER}
                  people={known(values, line.key, index)}
                  canBeSelf={buyerType === 'person' && index === 0}
                  onChange={(patch) => onChange(line.key, index, patch)}
                />
              ))}
            </div>
          </section>
        )
      })}
    </OrderSection>
  )
}
