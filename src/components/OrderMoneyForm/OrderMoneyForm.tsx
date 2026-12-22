'use client'

import { useState } from 'react'
import { MARK_METHODS, type MarkMethod, type MarkWhat } from '@/domain/orderMoney.mjs'
import { formatKzt } from '@/lib/format'
import type { OrderMoneyView } from '@/lib/orderMoney/view'
import { AdminButton } from '../AdminButton/AdminButton'
import { AdminChoice } from '../AdminChoice/AdminChoice'
import type { RunAction } from '../OrderMoney/OrderMoney'
import styles from '../OrderMoney/OrderMoney.module.css'

type Props = { money: OrderMoneyView; busy: boolean; run: RunAction; onClose: () => void }

/** «Бонусы» — только когда они у клиента есть, сразу с остатком. */
const methods = (balance: number) =>
  (Object.keys(MARK_METHODS) as MarkMethod[])
    .filter((value) => value !== 'bonus' || balance > 0)
    .map((value) => ({
      value,
      label:
        value === 'bonus'
          ? `${MARK_METHODS.bonus} (есть ${formatKzt(balance)})`
          : MARK_METHODS[value],
    }))

/**
 * «Оплата получена» в два шага: что пришло и чем заплатили → подтверждение с суммой словами.
 * Ключ создаётся один раз на открытую форму: повтор того же нажатия сервер узнаёт и не записывает.
 */
export function OrderMoneyForm({ money, busy, run, onClose }: Props) {
  const [key] = useState(() => crypto.randomUUID())
  const [what, setWhat] = useState<MarkWhat>(money.booking ? 'booking' : 'full')
  const [method, setMethod] = useState<MarkMethod | null>(money.method)
  const [amount, setAmount] = useState('')
  const [sure, setSure] = useState(false)

  const own = Number(amount.replace(/\s/g, ''))
  const sum = what === 'booking' ? money.booking : what === 'full' ? money.left : own
  const short = method === 'bonus' && sum > money.bonusBalance
  const sumOk = Number.isSafeInteger(sum) && sum > 0 && sum <= money.left && !short
  const options: { value: MarkWhat; label: string }[] = [
    ...(money.booking
      ? [{ value: 'booking' as const, label: `Бронь — ${formatKzt(money.booking)}` }]
      : []),
    {
      value: 'full',
      label: `${money.received > 0 ? 'Весь остаток' : 'Вся сумма'} — ${formatKzt(money.left)}`,
    },
    { value: 'other', label: 'Другая сумма' },
  ]

  if (sure && method)
    return (
      <div className={styles.form}>
        <p className={styles.title}>
          Отметить {formatKzt(sum)} по заказу {money.number}? Способ: {MARK_METHODS[method]}.
          {sum < money.left ? ` Останется ${formatKzt(money.left - sum)}.` : ''}
        </p>
        <p className={styles.note}>
          Клиент получит письмо об оплате.{' '}
          {method === 'bonus'
            ? 'Бонусы спишутся с его счёта. Отмените отметку — вернутся с прежним сроком.'
            : `Проверьте, что деньги действительно пришли${method === 'kaspi-credit' ? ' или рассрочка одобрена в Kaspi' : ''}.`}
        </p>
        <div className={styles.actions}>
          <AdminButton
            disabled={busy}
            onClick={() => run('mark', { key, what, amount: sum, method, seen: money.received })}
          >
            {busy ? 'Отмечаю…' : `Да, получено ${formatKzt(sum)}`}
          </AdminButton>
          <AdminButton secondary disabled={busy} onClick={() => setSure(false)}>
            Назад
          </AdminButton>
        </div>
      </div>
    )

  return (
    <div className={styles.form}>
      <AdminChoice legend="Что пришло" value={what} options={options} onChange={setWhat} />
      {what === 'other' && (
        <label className={styles.field}>
          Сумма, ₸
          <input
            inputMode="numeric"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^\d\s]/g, ''))}
          />
        </label>
      )}
      {what === 'other' && own > money.left && (
        <p className={styles.error}>Больше, чем осталось оплатить: {formatKzt(money.left)}.</p>
      )}
      <AdminChoice
        legend="Чем заплатил клиент"
        value={method}
        options={methods(money.bonusBalance)}
        onChange={setMethod}
      />
      {short && (
        <p className={styles.error}>
          Бонусов только {formatKzt(money.bonusBalance)}. Выберите «Другая сумма» и впишите её.
        </p>
      )}
      <div className={styles.actions}>
        <AdminButton disabled={!sumOk || !method} onClick={() => setSure(true)}>
          Дальше
        </AdminButton>
        <AdminButton secondary onClick={onClose}>
          Отмена
        </AdminButton>
      </div>
    </div>
  )
}
