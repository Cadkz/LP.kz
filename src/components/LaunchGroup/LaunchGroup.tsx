'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import { useEffect, useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import { AdminButton } from '../AdminButton/AdminButton'
import styles from './LaunchGroup.module.css'

const URL = '/api/admin/cabinet'
type Reply = { group: { id: number } | null }

/** В карточке «Даты групп»: открыть группу личного кабинета или создать её (уроки — по дням группы). */
export function LaunchGroup() {
  const { id } = useDocumentInfo()
  const [group, setGroup] = useState<Reply['group'] | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!id) return
    adminCall<Reply>(URL, { action: 'launch', id: Number(id) })
      .then((reply) => setGroup(reply.group))
      .catch((failure: Error) => setError(failure.message))
  }, [id])

  async function create() {
    setBusy(true)
    setError('')
    try {
      const reply = await adminCall<Reply>(URL, { action: 'create-group', id: Number(id) })
      if (reply.group) window.location.assign(`/admin/collections/study-groups/${reply.group.id}`)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не получилось. Повторите.')
      setBusy(false)
    }
  }

  if (!id || (group === undefined && !error)) return null
  return (
    <div className={styles.box}>
      {group && (
        <a href={`/admin/collections/study-groups/${group.id}`}>
          Открыть в личном кабинете: ученики, уроки, записи
        </a>
      )}
      {group === null && (
        <>
          <AdminButton secondary onClick={create} disabled={busy}>
            {busy ? 'Создаю…' : 'Создать группу в личном кабинете'}
          </AdminButton>
          <span className={styles.note}>
            Уроки заведутся по дням группы, оплатившие попадут в неё сами. Без кнопки она появится в
            кабинете с первой оплатой.
          </span>
        </>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
