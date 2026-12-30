'use client'

import { useState } from 'react'
import { REASON_MAX, REASON_MIN } from '@/domain/orderMoney.mjs'
import { AdminButton } from '../AdminButton/AdminButton'
import type { RunAction } from '../OrderMoney/OrderMoney'
import styles from '../OrderMoney/OrderMoney.module.css'
import { RefundHints } from '../RefundHints/RefundHints'

type Props = {
  /** Деньги по заказу были — что вернуть по правилам. */
  hints: string[]
  busy: boolean
  run: RunAction
  onClose: () => void
}

/** «Заказ не состоялся»: причина обязательна, заказ уходит из списка «Ждут оплаты». */
export function OrderMoneyClose({ hints, busy, run, onClose }: Props) {
  const [reason, setReason] = useState('')
  return (
    <div className={styles.form}>
      <RefundHints hints={hints} />
      <label className={styles.field}>
        Почему заказ не состоялся
        <input
          value={reason}
          maxLength={REASON_MAX}
          placeholder="Например: передумал, выбрал другую дату"
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <p className={styles.note}>
        Заказ уйдёт из списка ожидающих, напоминания о старте приходить не будут. Клиенту письмо не
        отправим. Вернуть заказ в работу можно в любой момент.
      </p>
      <div className={styles.actions}>
        <AdminButton
          disabled={busy || reason.trim().length < REASON_MIN}
          onClick={() => run('close', { reason })}
        >
          {busy ? 'Закрываю…' : 'Закрыть заказ'}
        </AdminButton>
        <AdminButton secondary disabled={busy} onClick={onClose}>
          Отмена
        </AdminButton>
      </div>
    </div>
  )
}
