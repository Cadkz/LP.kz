'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button } from '../Button/Button'
import styles from './PayByKaspi.module.css'

type Props = {
  number: string
  payKey: string
  /** Когда придёт счёт: «сегодня до 18:00». */
  invoiceAt: string
  /** Карта сейчас не работает: счёт — главный способ. */
  main?: boolean
}

/** Карта не прошла — счёт в Kaspi.kz на этот же заказ (аудит 28.12.2026, № 2). */
export function PayByKaspi({ number, payKey, invoiceAt, main }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function ask() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/pay/kaspi', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ number, key: payKey }),
      })
      const reply = await response.json().catch(() => ({}))
      if (response.ok) router.refresh()
      else setError(reply.error ?? 'Не получилось. Попробуйте ещё раз или позвоните нам.')
    } catch {
      setError('Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.')
    }
    setBusy(false)
  }

  return (
    <div className={`${styles.kaspi} ${main ? styles.main : ''}`}>
      <p className={styles.text}>
        {main ? '' : 'Не получается картой? '}Пришлём счёт в Kaspi.kz на ваш номер {invoiceAt}.
        Заказ останется тот же, оформлять заново не нужно.
      </p>
      <Button variant={main ? 'primary' : 'outline'} onClick={ask} disabled={busy}>
        {busy ? 'Проверяем оплату…' : 'Получить счёт в Kaspi.kz'}
      </Button>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
