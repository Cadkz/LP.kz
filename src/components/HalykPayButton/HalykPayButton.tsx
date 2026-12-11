'use client'

import { CreditCard } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { formatKzt } from '@/lib/format'
import { startHalykPay } from '@/lib/halykPay'
import { Button } from '../Button/Button'
import styles from './HalykPayButton.module.css'

type Props = { number: string; payKey: string; amount: number; label?: string }

/** Кнопка «Оплатить картой»: сервер готовит платёж, браузер уходит на страницу Halyk Bank. */
export function HalykPayButton({ number, payKey, amount, label }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pay() {
    setBusy(true)
    setError('')
    const result = await startHalykPay(number, payKey)
    if (result.state === 'paid') router.refresh()
    if (result.state === 'error') setError(result.error)
    // При переходе на страницу банка кнопка остаётся «Открываю…» — до ухода со страницы.
    if (result.state !== 'redirect') setBusy(false)
  }

  return (
    <div className={styles.pay}>
      <Button size="lg" onClick={pay} disabled={busy}>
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
