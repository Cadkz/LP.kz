import { CERTIFICATE_NOTE } from '@/domain/order.mjs'
import { personKey } from '@/domain/student.mjs'
import type { CartLine } from '@/lib/cart'
import { CartListenerRow } from '../CartListenerRow/CartListenerRow'
import { OrderSection } from '../OrderSection/OrderSection'
import styles from './CartListeners.module.css'

export type Listener = { name: string; phone: string; email: string; self: boolean }

export const EMPTY_LISTENER: Listener = { name: '', phone: '', email: '', self: false }

type Props = {
  /** Оплачиваемые курсы. */
  lines: CartLine[]
  /** Номер строки в корзине целиком — в ключах ошибок (`items.2.listeners.0.name`). */
  itemIndex: (key: string) => number
  seats: Record<string, number>
  listenersOf: (key: string) => Listener[]
  buyerType: 'person' | 'company'
  errors: Record<string, string>
  onChange: (key: string, index: number, patch: Partial<Listener>) => void
  step?: number
}

/** Люди, уже вписанные в других курсах: чтобы не набирать одного человека дважды. */
function known(
  lines: CartLine[],
  listenersOf: (key: string) => Listener[],
  skipKey: string,
  skipIndex: number,
) {
  const seen = new Map<string, Listener>()
  for (const line of lines) {
    const key = line.key
    listenersOf(key).forEach((item, index) => {
      if (key === skipKey && index === skipIndex) return
      if (!item.self && item.name.trim().length >= 5) seen.set(item.name.trim(), item)
    })
  }
  return [...seen.values()]
}

/** Та же почта у другого человека: кабинет и сертификат у каждого слушателя свои. */
function sharesEmail(people: Listener[], index: number) {
  const mine = people[index]
  const email = mine?.email.trim().toLowerCase()
  if (!mine || mine.self || !email) return false
  return people.some(
    (other, i) =>
      i !== index &&
      !other.self &&
      other.email.trim().toLowerCase() === email &&
      personKey(other.name) !== personKey(mine.name),
  )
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
 * карточках (владелец 07.12: курсы сливались). Курс один — без шапки, он и так в шаге 1; одно
 * место — только выбор «Я сам(а) / Другой человек» (аудит 15.12.2026). Нужны только оплачиваемым курсам.
 */
export function CartListeners({
  lines,
  itemIndex,
  seats,
  listenersOf,
  buyerType,
  errors,
  onChange,
  step,
}: Props) {
  if (lines.length === 0) return null
  const several = lines.length > 1
  return (
    <OrderSection title="Кто будет учиться" step={step} note={CERTIFICATE_NOTE}>
      {lines.map((line, lineIndex) => {
        const count = seats[line.key] ?? 1
        const item = itemIndex(line.key)
        const listError = errors[`items.${item}.listeners`]
        return (
          <section
            key={line.key}
            className={several || count > 1 ? styles.course : styles.single}
            aria-label={line.title}
          >
            {several && (
              <header className={styles.head}>
                <span className={styles.overline}>
                  Курс {lineIndex + 1} из {lines.length}
                </span>
                <span className={styles.courseTitle}>{line.title}</span>
                <span className={styles.meta}>
                  {[line.period, seatsText(count)].filter(Boolean).join(' · ')}
                </span>
              </header>
            )}
            <div className={styles.rows}>
              {Array.from({ length: count }, (_, index) => (
                <CartListenerRow
                  // Номер места — ключ: строки добавляются и убираются только с конца.
                  // biome-ignore lint/suspicious/noArrayIndexKey: номер места не меняется местами
                  key={index}
                  id={`items.${item}.listeners.${index}`}
                  index={index}
                  single={!several && count === 1}
                  value={listenersOf(line.key)[index] ?? EMPTY_LISTENER}
                  sharedEmail={sharesEmail(listenersOf(line.key).slice(0, count), index)}
                  people={known(lines, listenersOf, line.key, index)}
                  errors={errors}
                  canBeSelf={buyerType === 'person' && index === 0}
                  onChange={(patch) => onChange(line.key, index, patch)}
                />
              ))}
            </div>
            {listError && (
              <p className={styles.error} role="alert">
                {listError}
              </p>
            )}
          </section>
        )
      })}
    </OrderSection>
  )
}
