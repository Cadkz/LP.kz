'use client'

import { useState } from 'react'
import { CERTIFICATE_NOTE } from '@/domain/order.mjs'
import { OrderInput } from '../OrderInput/OrderInput'
import { OrderSection, orderSectionStyles as section } from '../OrderSection/OrderSection'
import styles from './OrderListeners.module.css'

type Props = {
  seats: number
  buyerType: 'person' | 'company'
  errors: Record<string, string>
}

/**
 * Слушатели (ТЗ): по блоку ФИО / телефон / почта на каждое место. Физлицо, которое учится само,
 * отмечает «Это я» у первого слушателя — данные берутся из блока «Покупатель».
 */
export function OrderListeners({ seats, buyerType, errors }: Props) {
  const [self, setSelf] = useState(true)
  const canBeSelf = buyerType === 'person'
  return (
    <OrderSection title={seats > 1 ? 'Слушатели' : 'Слушатель'} note={CERTIFICATE_NOTE}>
      {Array.from({ length: seats }, (_, index) => {
        const mine = index === 0 && canBeSelf && self
        const key = `listeners.${index}`
        return (
          // Порядковый номер — и есть ключ: блоки только добавляются и убираются с конца.
          // biome-ignore lint/suspicious/noArrayIndexKey: номер места не меняется местами
          <div key={index} className={styles.block}>
            <p className={styles.title}>Слушатель {index + 1}</p>
            {index === 0 && canBeSelf && (
              <label className={styles.self}>
                <input
                  type="checkbox"
                  name="listeners.0.self"
                  checked={self}
                  onChange={(event) => setSelf(event.target.checked)}
                  className={styles.check}
                />
                <span>Это я — данные как у покупателя</span>
              </label>
            )}
            {!mine && (
              <div className={section.grid}>
                <div className={section.wide}>
                  <OrderInput
                    name={`${key}.name`}
                    label="Фамилия, имя, отчество (при наличии)"
                    hint="Как написать в сертификате"
                    error={errors[`${key}.name`]}
                  />
                </div>
                <OrderInput
                  name={`${key}.phone`}
                  label="Телефон"
                  type="tel"
                  inputMode="tel"
                  placeholder="+7 701 123-45-67"
                  error={errors[`${key}.phone`]}
                />
                <OrderInput
                  name={`${key}.email`}
                  label="Почта"
                  type="email"
                  inputMode="email"
                  error={errors[`${key}.email`]}
                />
              </div>
            )}
          </div>
        )
      })}
    </OrderSection>
  )
}
