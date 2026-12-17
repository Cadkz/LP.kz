import type { Listener } from '../CartListeners/CartListeners'
import { OrderInput } from '../OrderInput/OrderInput'
import { orderSectionStyles as section } from '../OrderSection/OrderSection'
import styles from './CartListenerRow.module.css'

type Props = {
  id: string
  index: number
  /** Единственный слушатель заказа: номер не нужен. */
  single?: boolean
  value: Listener
  /** Уже вписанные в других курсах — «Заполнить как…». */
  people: Listener[]
  canBeSelf: boolean
  /** Эта почта вписана и у другого слушателя курса. */
  sharedEmail: boolean
  /** Ошибки формы; ключи — `${id}.name` и т. п. */
  errors: Record<string, string>
  onChange: (patch: Partial<Listener>) => void
}

/**
 * Один слушатель. Вместо галочки «Это я» — явный выбор «Я сам(а) / Другой человек»: галочку
 * неопытный покупатель легко пропускает или не понимает.
 */
export function CartListenerRow({
  id,
  index,
  single = false,
  value,
  people,
  canBeSelf,
  sharedEmail,
  errors,
  onChange,
}: Props) {
  const mine = canBeSelf && value.self
  return (
    <div className={styles.row}>
      {!single && (
        <div className={styles.rowHead}>
          <p className={styles.title}>Слушатель {index + 1}</p>
          {people.length > 0 && !mine && (
            <select
              className={styles.pick}
              value=""
              aria-label={`Заполнить слушателя ${index + 1} как`}
              onChange={(event) => {
                const person = people.find((p) => p.name.trim() === event.target.value)
                if (person)
                  onChange({ name: person.name, phone: person.phone, email: person.email })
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
      )}
      {canBeSelf && (
        <div className={styles.who} role="radiogroup" aria-label={`Кто слушатель ${index + 1}`}>
          {[
            { self: true, label: 'Я сам(а) — данные как выше' },
            { self: false, label: 'Другой человек' },
          ].map((option) => (
            <label key={option.label} className={styles.whoOption}>
              <input
                type="radio"
                name={`${id}.self`}
                checked={value.self === option.self}
                onChange={() => onChange({ self: option.self })}
                className={styles.radio}
              />
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      )}
      {!mine && (
        <div className={section.grid}>
          <div className={section.wide}>
            <OrderInput
              name={`${id}.name`}
              label="Фамилия, имя, отчество (при наличии)"
              hint="Так будет написано в сертификате"
              value={value.name}
              error={errors[`${id}.name`]}
              onChange={(event) => onChange({ name: event.target.value })}
            />
          </div>
          <OrderInput
            name={`${id}.phone`}
            label="Телефон"
            type="tel"
            inputMode="tel"
            placeholder="+7 701 123-45-67"
            value={value.phone}
            error={errors[`${id}.phone`]}
            onChange={(event) => onChange({ phone: event.target.value })}
          />
          <OrderInput
            name={`${id}.email`}
            label="Почта"
            type="email"
            inputMode="email"
            hint={
              sharedEmail
                ? 'Лучше своя почта у каждого: на неё придут ссылка на занятия и вход в кабинет'
                : undefined
            }
            value={value.email}
            error={errors[`${id}.email`]}
            onChange={(event) => onChange({ email: event.target.value })}
          />
        </div>
      )}
    </div>
  )
}
