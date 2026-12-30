'use client'

import { useState } from 'react'
import {
  type MarkMethod,
  REASON_MAX,
  REASON_MIN,
  REFUND_PLACES,
  type RefundPlace,
} from '@/domain/orderMoney.mjs'
import { formatKzt } from '@/lib/format'
import type { OrderMoneyView } from '@/lib/orderMoney/view'
import { AdminButton } from '../AdminButton/AdminButton'
import { AdminChoice } from '../AdminChoice/AdminChoice'
import type { RunAction } from '../OrderMoney/OrderMoney'
import styles from '../OrderMoney/OrderMoney.module.css'
import { RefundHints } from '../RefundHints/RefundHints'
import { SeatPick } from '../SeatPick/SeatPick'

type Props = {
  money: OrderMoneyView
  /** bank — вернули на карту: сумму скажет банк. */
  bank: boolean
  busy: boolean
  run: RunAction
  onClose: () => void
}

const PLACES = (Object.keys(REFUND_PLACES) as RefundPlace[]).map((value) => ({
  value,
  label: REFUND_PLACES[value],
}))

/** Порядок действий для возврата на карту: сайт деньги не возвращает. */
function BankSteps() {
  return (
    <ol className={styles.steps}>
      <li>Договоритесь с клиентом о сумме: правила — «Правила возврата» на сайте.</li>
      <li>
        Верните деньги в кабинете банка epay.homebank.kz — это делает тот, у кого есть туда вход.
        Сайт сам деньги не возвращает.
      </li>
      <li>Ответьте ниже, что с местом, и нажмите «Спросить банк». Сумму возврата назовёт банк.</li>
      <li>Банк ещё не показывает возврат — ничего не изменится, нажмите позже.</li>
      <li>Когда банк подтвердит, отправьте клиенту готовое письмо в блоке ниже.</li>
    </ol>
  )
}

/**
 * Возврат целиком или частью (аудит 28.12.2026, № 42 и 43). Kaspi, счёт и бонусы менеджер записывает
 * сам, возврат на карту — только ответ банка. Что с местом — спрашиваем всегда: от этого зависят остаток,
 * группа и доступ к урокам.
 */
export function OrderRefund({ money, bank, busy, run, onClose }: Props) {
  const { methods, seats, settled } = money.refund
  const [key] = useState(() => crypto.randomUUID())
  const [method, setMethod] = useState<MarkMethod | null>(methods[0]?.value ?? null)
  const available = methods.find((row) => row.value === method)?.amount ?? 0
  const [amount, setAmount] = useState('')
  const [place, setPlace] = useState<RefundPlace | null>(null)
  const [picked, setPicked] = useState(settled ? [] : seats.map((seat) => seat.key))
  const [reason, setReason] = useState('')

  const sum = Number(amount.replace(/\s/g, ''))
  const sumOk = bank || (Number.isSafeInteger(sum) && sum > 0 && sum <= available)
  const all = !bank && sum >= money.received
  const placeOk = place !== null && !(place === 'keep' && all)
  const seatsOk = place !== 'leave' || picked.length > 0 || settled
  const ready = sumOk && placeOk && seatsOk && reason.trim().length >= REASON_MIN
  return (
    <div className={styles.form}>
      <RefundHints hints={money.refund.hints} />
      {bank ? (
        <BankSteps />
      ) : (
        <>
          <p className={styles.note}>
            Сначала верните деньги клиенту, потом запишите это здесь. Сайт сам ничего не переводит.
          </p>
          <AdminChoice
            legend="Как вернули"
            value={method}
            options={methods.map((row) => ({
              value: row.value,
              label: `${row.label} (пришло ${formatKzt(row.amount)})`,
            }))}
            onChange={setMethod}
          />
          <label className={styles.field}>
            Сколько вернули, ₸
            <input
              inputMode="numeric"
              autoComplete="off"
              value={amount}
              onChange={(event) => setAmount(event.target.value.replace(/[^\d\s]/g, ''))}
            />
          </label>
          <div className={styles.actions}>
            <AdminButton secondary onClick={() => setAmount(String(available))}>
              Всю сумму: {formatKzt(available)}
            </AdminButton>
          </div>
          {sum > available && (
            <p className={styles.error}>Больше, чем пришло: {formatKzt(available)}.</p>
          )}
        </>
      )}
      <AdminChoice legend="Что с местом" value={place} options={PLACES} onChange={setPlace} />
      {place === 'keep' && all && (
        <p className={styles.error}>
          Вернули все деньги — выберите «Отказался» или «Заплатит заново».
        </p>
      )}
      {place === 'leave' && (seats.length > 1 || (settled && seats.length > 0)) && (
        <SeatPick
          legend="Кто и от какого курса отказался"
          seats={seats}
          value={picked}
          onChange={setPicked}
        />
      )}
      {place === 'leave' && settled && (
        <p className={styles.note}>
          По заказу уже есть отказ. Этот возврат по нему же — никого не отмечайте.
        </p>
      )}
      <label className={styles.field}>
        Причина (видят только сотрудники)
        <input
          value={reason}
          maxLength={REASON_MAX}
          placeholder="Например: отказался за 3 рабочих дня, удержали 20 %"
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <div className={styles.actions}>
        <AdminButton
          disabled={busy || !ready}
          onClick={() =>
            bank
              ? run('refund-check', { place, seats: picked, reason })
              : run('refund', {
                  key,
                  method,
                  amount: sum,
                  place,
                  seats: picked,
                  reason,
                  seen: money.received,
                })
          }
        >
          {bank
            ? busy
              ? 'Спрашиваю банк…'
              : 'Спросить банк'
            : busy
              ? 'Записываю…'
              : `Записать возврат${sumOk ? ` ${formatKzt(sum)}` : ''}`}
        </AdminButton>
        <AdminButton secondary disabled={busy} onClick={onClose}>
          Отмена
        </AdminButton>
      </div>
    </div>
  )
}
