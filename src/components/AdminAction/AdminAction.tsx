'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from './AdminAction.module.css'

type Props = { url: string; action: string; label: string; busyLabel: string }

/** Кнопка служебной страницы админки: запрос к своему API, ответ сервера текстом под кнопкой. */
export function AdminAction({ url, action, label, busyLabel }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  async function run() {
    setBusy(true)
    setMessage('')
    try {
      const reply = await adminCall<{ message: string }>(url, { action })
      setFailed(false)
      setMessage(reply.message)
      router.refresh()
    } catch (failure) {
      setFailed(true)
      setMessage(failure instanceof Error ? failure.message : 'Не получилось. Повторите.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className={styles.root}>
      <AdminButton onClick={run} disabled={busy}>
        {busy ? busyLabel : label}
      </AdminButton>
      {message && (
        <p className={failed ? styles.error : styles.ok} role={failed ? 'alert' : 'status'}>
          {message}
        </p>
      )}
    </div>
  )
}
