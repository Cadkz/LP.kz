'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import styles from './OrderInvoiceLink.module.css'

/**
 * Ссылка на счёт PDF в карточке заказа организации (админка). Счёт собирается по снимку заказа
 * и текущим реквизитам из «Реквизиты для счёта»; открывается только вошедшему в админку.
 */
export function OrderInvoiceLink() {
  const { id } = useDocumentInfo()
  const type = useFormFields(([fields]) => fields['buyer.type']?.value)
  if (!id || type !== 'company') return null
  return (
    <p className={styles.box}>
      <a href={`/api/order/invoice?id=${id}`} target="_blank" rel="noreferrer">
        Открыть счёт на оплату (PDF)
      </a>
    </p>
  )
}
