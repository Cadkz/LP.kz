'use client'

import { TextInput, useField } from '@payloadcms/ui'
import type { DefaultCellComponentProps, NumberFieldClientComponent } from 'payload'
import styles from './AdminMoney.module.css'

/** 229680 → «229 680»: «₸» уже стоит в названии поля и колонки. */
const spaced = (value: unknown) =>
  typeof value === 'number' ? new Intl.NumberFormat('ru-RU').format(value) : ''

/**
 * Сумма в карточке заказа и оплаты (аудит 28.12.2026, № 45): с пробелами между тысячами. Только показ —
 * эти поля пишет сервер, в админке их не правят. Обычное поле числа показывало «229680».
 */
export const MoneyField: NumberFieldClientComponent = ({ field, path }) => {
  const { value } = useField<number>({ path })
  return (
    <TextInput
      path={path}
      label={field.label}
      description={field.admin?.description}
      value={spaced(value)}
      className={styles.field}
      readOnly
    />
  )
}

/** Та же сумма в списке. */
export function MoneyCell({ cellData }: DefaultCellComponentProps) {
  return <span>{spaced(cellData) || '—'}</span>
}
