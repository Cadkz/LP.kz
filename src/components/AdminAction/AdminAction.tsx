'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from './AdminAction.module.css'

type Props = { url: string; action: string; label: string; busyLabel: string }
type Reply = { message: string; link?: string; details?: string[] }

/**
 * Кнопка служебной страницы админки: запрос к своему API, ответ сервера текстом под кнопкой
 * (с подробностями строками и ссылкой, если сервер их прислал).
 */
export function AdminAction({ url, action, label, busyLabel }: Props) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [failed, setFailed] = useState(false)
  const [extra, setExtra] = useState<Omit<Reply, 'message'>>({})
  async function run() {
    setBusy(true)
    setMessage('')
    setExtra({})
    try {
      const reply = await adminCall<Reply>(url, { action })
      setFailed(false)
      setMessage(reply.message)
      setExtra({ link: reply.link, details: reply.details })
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
      {extra.details && extra.details.length > 0 && (
        <ul className={styles.details}>
          {extra.details.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
      {extra.link && (
        <a href={extra.link} target="_blank" rel="noreferrer">
          Открыть в Битрикс24
        </a>
      )}
    </div>
  )
}
