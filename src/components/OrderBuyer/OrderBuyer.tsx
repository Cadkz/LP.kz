import type { KnownBuyer } from '@/lib/cartMemory'
import { OrderInput } from '../OrderInput/OrderInput'
import { OrderSection, orderSectionStyles as section } from '../OrderSection/OrderSection'
import styles from './OrderBuyer.module.css'

type Props = {
  type: 'person' | 'company'
  onType: (type: 'person' | 'company') => void
  errors: Record<string, string>
  /** В корзине — шаг с номером и своим заголовком. */
  step?: number
  title?: string
  /** Почта необязательна: в корзине только заявки без дат (14.12). */
  emailOptional?: boolean
  /** Есть платные курсы: сотрудников организации впишут после оплаты (аудит 25.12.2026, № 33). */
  seatsOnly?: boolean
  /** Заявка без оплаты: слова «заказ» в подсказках нет. */
  application?: boolean
  /** Уже известное: вписали раньше в этой вкладке или пришли по ссылке из письма. */
  initial?: KnownBuyer
}

const TYPES = [
  { value: 'person', label: 'Физическое лицо' },
  { value: 'company', label: 'Организация' },
] as const

/** Покупатель (ТЗ): физлицо — ФИО и контакты; организация — название, БИН, адрес и контактное лицо. */
export function OrderBuyer({
  type,
  onType,
  errors,
  step,
  title = 'Покупатель',
  emailOptional = false,
  seatsOnly = false,
  application = false,
  initial = {},
}: Props) {
  const company = type === 'company'
  return (
    <OrderSection title={title} step={step}>
      <div className={styles.switch} role="radiogroup" aria-label="Кто покупает">
        {TYPES.map((item) => (
          <label key={item.value} className={styles.option}>
            <input
              type="radio"
              name="buyer.type"
              value={item.value}
              checked={type === item.value}
              onChange={() => onType(item.value)}
              className={styles.radio}
            />
            <span>{item.label}</span>
          </label>
        ))}
      </div>
      <div className={section.grid}>
        {company && (
          <>
            <div className={section.wide}>
              <OrderInput
                name="buyer.company"
                label="Название организации"
                autoComplete="organization"
                defaultValue={initial.company}
                error={errors['buyer.company']}
              />
            </div>
            <OrderInput
              name="buyer.bin"
              label="БИН"
              inputMode="numeric"
              maxLength={14}
              defaultValue={initial.bin}
              error={errors['buyer.bin']}
            />
            <OrderInput
              name="buyer.address"
              label="Юридический адрес"
              hint="Будет в счёте на оплату"
              defaultValue={initial.address}
              error={errors['buyer.address']}
            />
          </>
        )}
        <div className={section.wide}>
          <OrderInput
            name="buyer.name"
            label={company ? 'Контактное лицо' : 'Фамилия, имя, отчество (при наличии)'}
            autoComplete="name"
            defaultValue={initial.name}
            error={errors['buyer.name']}
          />
        </div>
        <OrderInput
          name="buyer.phone"
          label="Телефон"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          defaultValue={initial.phone}
          placeholder="+7 701 123-45-67"
          hint="Позвоним только по этой записи. Не успеете оформить — напомним"
          error={errors['buyer.phone']}
        />
        <OrderInput
          name="buyer.email"
          label={emailOptional ? 'Почта (если удобно)' : 'Почта'}
          type="email"
          inputMode="email"
          autoComplete="email"
          defaultValue={initial.email}
          optional={emailOptional}
          hint={
            emailOptional
              ? 'Можно без почты: менеджер позвонит'
              : application
                ? 'Напишем на неё, когда откроется запись'
                : company
                  ? 'Пришлём на неё заказ и счёт'
                  : 'Пришлём на неё заказ'
          }
          error={errors['buyer.email']}
        />
      </div>
      {company && seatsOnly && (
        <p className={styles.later}>
          Для счёта нужно только число мест. ФИО и почту сотрудников попросим после оплаты.
        </p>
      )}
    </OrderSection>
  )
}
