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
}

const TYPES = [
  { value: 'person', label: 'Физическое лицо' },
  { value: 'company', label: 'Организация' },
] as const

/** Покупатель (ТЗ): физлицо — ФИО и контакты; организация — название, БИН, адрес и контактное лицо. */
export function OrderBuyer({ type, onType, errors, step, title = 'Покупатель' }: Props) {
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
                error={errors['buyer.company']}
              />
            </div>
            <OrderInput
              name="buyer.bin"
              label="БИН"
              inputMode="numeric"
              maxLength={14}
              error={errors['buyer.bin']}
            />
            <OrderInput
              name="buyer.address"
              label="Юридический адрес"
              hint="Будет в счёте на оплату"
              error={errors['buyer.address']}
            />
          </>
        )}
        <div className={section.wide}>
          <OrderInput
            name="buyer.name"
            label={company ? 'Контактное лицо' : 'Фамилия, имя, отчество (при наличии)'}
            autoComplete="name"
            error={errors['buyer.name']}
          />
        </div>
        <OrderInput
          name="buyer.phone"
          label="Телефон"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="+7 701 123-45-67"
          error={errors['buyer.phone']}
        />
        <OrderInput
          name="buyer.email"
          label="Почта"
          type="email"
          inputMode="email"
          autoComplete="email"
          hint={company ? 'Пришлём на неё заказ и счёт' : 'Пришлём на неё заказ'}
          error={errors['buyer.email']}
        />
      </div>
    </OrderSection>
  )
}
