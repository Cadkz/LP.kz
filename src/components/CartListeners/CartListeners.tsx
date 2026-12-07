import { CERTIFICATE_NOTE } from '@/domain/order.mjs'
import type { CartLine } from '@/lib/cartPreview'
import { OrderInput } from '../OrderInput/OrderInput'
import { OrderSection, orderSectionStyles as section } from '../OrderSection/OrderSection'
import styles from './CartListeners.module.css'

export type Listener = { name: string; phone: string; email: string; self: boolean }

export const EMPTY_LISTENER: Listener = { name: '', phone: '', email: '', self: false }

type Props = {
  lines: CartLine[]
  seats: Record<string, number>
  values: Record<string, Listener[]>
  buyerType: 'person' | 'company'
  onChange: (key: string, index: number, patch: Partial<Listener>) => void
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

/**
 * Слушатели по курсам (решение 07.12): N мест — N строк. Нужны только курсам, за которые платят
 * (сразу или после подтверждения); у резерва и заявки слушателей уточнит менеджер. Один человек
 * на нескольких курсах выбирается из списка «Заполнить как», без повторного набора.
 */
export function CartListeners({ lines, seats, values, buyerType, onChange }: Props) {
  if (lines.length === 0) return null
  return (
    <OrderSection title="Слушатели" note={CERTIFICATE_NOTE}>
      {lines.map((line, lineIndex) => (
        <div key={line.key} className={styles.course}>
          <p className={styles.courseTitle}>{line.title}</p>
          {Array.from({ length: seats[line.key] ?? 1 }, (_, index) => {
            const item = values[line.key]?.[index] ?? EMPTY_LISTENER
            const people = known(values, line.key, index)
            const id = `${line.key}.${index}`
            const canBeSelf = buyerType === 'person' && index === 0
            return (
              // Номер места — ключ: строки добавляются и убираются только с конца.
              // biome-ignore lint/suspicious/noArrayIndexKey: номер места не меняется местами
              <div key={index} className={styles.block}>
                <div className={styles.row}>
                  <p className={styles.title}>Слушатель {index + 1}</p>
                  {people.length > 0 && !item.self && (
                    <select
                      className={styles.pick}
                      value=""
                      aria-label={`Заполнить слушателя ${index + 1} как`}
                      onChange={(event) => {
                        const person = people.find((p) => p.name.trim() === event.target.value)
                        if (person)
                          onChange(line.key, index, {
                            name: person.name,
                            phone: person.phone,
                            email: person.email,
                          })
                      }}
                    >
                      <option value="">Заполнить как…</option>
                      {people.map((person) => (
                        <option key={person.name} value={person.name.trim()}>
                          {person.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {canBeSelf && (
                  <label className={styles.self}>
                    <input
                      type="checkbox"
                      checked={item.self}
                      onChange={(event) =>
                        onChange(line.key, index, { self: event.target.checked })
                      }
                      className={styles.check}
                    />
                    <span>
                      {lineIndex === 0
                        ? 'Это я — данные как у покупателя'
                        : 'Это я — тоже учусь на этом курсе'}
                    </span>
                  </label>
                )}
                {!(canBeSelf && item.self) && (
                  <div className={section.grid}>
                    <div className={section.wide}>
                      <OrderInput
                        name={`${id}.name`}
                        label="Фамилия, имя, отчество (при наличии)"
                        hint="Как написать в сертификате"
                        value={item.name}
                        onChange={(event) =>
                          onChange(line.key, index, { name: event.target.value })
                        }
                      />
                    </div>
                    <OrderInput
                      name={`${id}.phone`}
                      label="Телефон"
                      type="tel"
                      inputMode="tel"
                      placeholder="+7 701 123-45-67"
                      value={item.phone}
                      onChange={(event) => onChange(line.key, index, { phone: event.target.value })}
                    />
                    <OrderInput
                      name={`${id}.email`}
                      label="Почта"
                      type="email"
                      inputMode="email"
                      value={item.email}
                      onChange={(event) => onChange(line.key, index, { email: event.target.value })}
                    />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </OrderSection>
  )
}
