'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from './ImportRun.module.css'

type Step = { step: string; offset: number }
type Reply = { message: string; next: Step | null; errors: string[] }
type Line = { text: string; error?: boolean }

const START: Step = { step: 'catalog', offset: 0 }
/** Только отзывы (добавлены 04.12.2026): не переносить заново курсы, тренеров и новости. */
const REVIEWS: Step = { step: 'reviews', offset: 0 }

/**
 * Кнопка «Перенести со старого сайта»: браузер вызывает шаги переноса по очереди (каждый —
 * несколько секунд на сервере) и показывает ход. Упал шаг — «Продолжить» с того же места.
 * «Только отзывы» — один шаг «Отзывы» без остальных.
 */
export function ImportRun() {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [log, setLog] = useState<Line[]>([])
  const [resume, setResume] = useState<Step | null>(null)
  const [only, setOnly] = useState<string | null>(null)

  async function run(from: Step, onlyStep: string | null = null) {
    setOnly(onlyStep)
    setBusy(true)
    setResume(null)
    if (from === START || from === REVIEWS) setLog([])
    let current: Step | null = from
    try {
      while (current) {
        const reply: Reply = await adminCall<Reply>('/api/admin/import', current)
        const lines: Line[] = [
          { text: reply.message },
          ...reply.errors.map((text) => ({ text, error: true })),
        ]
        setLog((prev) => [...prev, ...lines])
        current = reply.next && (!onlyStep || reply.next.step === onlyStep) ? reply.next : null
      }
      setLog((prev) => [...prev, { text: 'Готово: перенос закончен.' }])
      router.refresh()
    } catch (failure) {
      setLog((prev) => [
        ...prev,
        { text: failure instanceof Error ? failure.message : 'Не получилось.', error: true },
      ])
      setResume(current)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.root}>
      <div className={styles.buttons}>
        <AdminButton onClick={() => run(START)} disabled={busy}>
          {busy ? 'Переношу… не закрывайте страницу' : 'Перенести со старого сайта'}
        </AdminButton>
        <AdminButton secondary onClick={() => run(REVIEWS, 'reviews')} disabled={busy}>
          Перенести только отзывы
        </AdminButton>
        {resume && !busy && (
          <AdminButton secondary onClick={() => run(resume, only)}>
            Продолжить
          </AdminButton>
        )}
      </div>
      {log.length > 0 && (
        <ul className={styles.log} aria-live="polite">
          {log.map((line, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: журнал только дописывается
            <li key={i} className={line.error ? styles.error : styles.ok}>
              {line.text}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
