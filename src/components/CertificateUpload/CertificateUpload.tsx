'use client'

import { type ChangeEvent, useRef, useState } from 'react'
import type { MemberRow } from '@/lib/cabinet/admin'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from './CertificateUpload.module.css'

/** Через сервер Vercel не проходит больше 4,5 МБ. */
const MAX_BYTES = 4 * 1024 * 1024

/** Файл в «Сертификаты», потом ссылка на него — у ученика. Права проверяет админка. */
async function upload(memberId: number, file: File) {
  const form = new FormData()
  form.set('file', file)
  const saved = await fetch('/api/certificates', { method: 'POST', body: form })
  const doc = ((await saved.json().catch(() => null)) as { doc?: { id: number } } | null)?.doc
  if (!saved.ok || !doc) throw new Error('Файл не загрузился. Нужен PDF до 4 МБ.')
  const linked = await fetch(`/api/group-members/${memberId}`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ certificate: doc.id }),
  })
  if (!linked.ok) throw new Error('Файл загружен, но не записался ученику. Повторите.')
}

/** Сертификат ученика прямо в списке группы: загрузить PDF, открыть или заменить. */
export function CertificateUpload({ member, onSave }: { member: MemberRow; onSave: () => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Тот же файл можно выбрать ещё раз после ошибки.
    event.target.value = ''
    if (!file) return
    if (file.size > MAX_BYTES) {
      setError('Файл больше 4 МБ.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await upload(member.id, file)
      onSave()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не получилось. Повторите.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.box}>
      {member.certificate && (
        <a href={member.certificate.href} target="_blank" rel="noreferrer">
          {member.certificate.title}
        </a>
      )}
      <input
        ref={input}
        type="file"
        accept="application/pdf"
        hidden
        aria-label={`Сертификат: ${member.name}`}
        onChange={pick}
      />
      <AdminButton secondary disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'Загружаю…' : member.certificate ? 'Заменить' : 'Загрузить PDF'}
      </AdminButton>
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  )
}
