'use client'

import { useState } from 'react'
import { REASON_MAX, REASON_MIN } from '@/domain/orderMoney.mjs'
import { formatKzt } from '@/lib/format'
import type { HistoryLine, OrderMoneyView } from '@/lib/orderMoney/view'
import { AdminButton } from '../AdminButton/AdminButton'
import type { RunAction } from '../OrderMoney/OrderMoney'
import styles from '../OrderMoney/OrderMoney.module.css'

type Props = { money: OrderMoneyView; busy: boolean; run: RunAction }

/** Отмена ошибочной записи, причина обязательна. Вернули деньги клиенту — это «Вернули деньги» выше. */
function CancelForm({ line, busy, run, onClose }: Omit<Props, 'money'> & CancelProps) {
  const [reason, setReason] = useState('')
  return (
    <div className={styles.form}>
      <p className={styles.note}>
        {line.refund
          ? 'Только если возврат записали по ошибке: деньги и место вернутся как были.'
          : 'Только если отметили по ошибке. Вернули деньги клиенту — нажмите выше «Вернули деньги».'}
      </p>
      <label className={styles.field}>
        Причина
        <input
          value={reason}
          maxLength={REASON_MAX}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <div className={styles.actions}>
        <AdminButton
          disabled={busy || reason.trim().length < REASON_MIN}
          onClick={async () => {
            if (await run('cancel', { markId: line.markId, reason })) onClose()
          }}
        >
          {busy
            ? 'Отменяю…'
            : `Отменить ${line.refund ? 'запись о возврате' : 'отметку'} на ${formatKzt(line.amount)}`}
        </AdminButton>
        <AdminButton secondary disabled={busy} onClick={onClose}>
          Не отменять
        </AdminButton>
      </div>
    </div>
  )
}

type CancelProps = { line: HistoryLine; onClose: () => void }

/** История оплат и возвратов заказа: кто, когда, сколько и чем; отменённые — зачёркнуты, с причиной. */
export function OrderMoneyHistory({ money, busy, run }: Props) {
  const [cancelling, setCancelling] = useState<string | null>(null)
  if (!money.history.length) return null
  return (
    <ul className={styles.history}>
      {money.history.map((line) => (
        <li key={line.id} className={styles.line}>
          <p className={line.cancelled ? styles.struck : undefined}>
            {line.refund ? 'Вернули ' : ''}
            {formatKzt(line.amount)}, {line.method}.{' '}
            {line.markId || line.cancelled ? (line.refund ? 'Записал: ' : 'Отметил: ') : ''}
            {line.who}, {line.at}
          </p>
          {line.note && !line.cancelled && <p className={styles.note}>{line.note}</p>}
          {line.mail && !line.cancelled && <p className={styles.note}>{line.mail}</p>}
          {line.cancelled && (
            <p className={styles.note}>
              {line.cancelled.kind}: {line.cancelled.reason}. Отменил: {line.cancelled.who},{' '}
              {line.cancelled.at}
            </p>
          )}
          {line.markId &&
            money.allowed &&
            (cancelling === line.id ? (
              <CancelForm line={line} busy={busy} run={run} onClose={() => setCancelling(null)} />
            ) : (
              <AdminButton secondary disabled={busy} onClick={() => setCancelling(line.id)}>
                {line.refund ? 'Записали по ошибке' : 'Отменить отметку'}
              </AdminButton>
            ))}
        </li>
      ))}
    </ul>
  )
}
