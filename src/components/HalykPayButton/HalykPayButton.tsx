'use client'

import { CreditCard } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { formatKzt } from '@/lib/format'
import { orderPayPath, startHalykPay } from '@/lib/halykPay'
import { Button } from '../Button/Button'
import styles from './HalykPayButton.module.css'

type Props = { number: string; payKey: string; amount: number; label?: string; quiet?: boolean }

/**
 * Кнопка «Оплатить картой»: сервер готовит платёж, браузер уходит на страницу Halyk Bank. Банк не
 * принимает карты — ведёт на страницу заказа с другим способом. `quiet` — оплата картой не главная.
 */
export function HalykPayButton({ number, payKey, amount, label, quiet }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pay() {
    setBusy(true)
    setError('')
    const result = await startHalykPay(number, payKey)
    if (result.state === 'paid') router.refresh()
    if (result.state === 'error' || result.state === 'refused') setError(result.error)
    if (result.state === 'refused') {
      router.push(orderPayPath(number, payKey))
      router.refresh()
    }
    // При переходе на страницу банка кнопка остаётся «Открываю…» — до ухода со страницы.
    if (result.state !== 'redirect') setBusy(false)
  }

  return (
    <div className={styles.pay}>
      <Button
        size={quiet ? undefined : 'lg'}
        variant={quiet ? 'outline' : undefined}
        onClick={pay}
        disabled={busy}
      >
        <CreditCard size={20} strokeWidth={1.75} aria-hidden />
        {busy ? 'Открываю страницу банка…' : (label ?? `Оплатить картой ${formatKzt(amount)}`)}
      </Button>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
