'use client'

import { useDocumentDrawer, useDocumentInfo } from '@payloadcms/ui'
import { useCallback, useEffect, useState } from 'react'
import { adminCall } from '@/lib/adminCall'
import type { MemberRow } from '@/lib/cabinet/admin'
import { GroupMemberRow } from '../GroupMemberRow/GroupMemberRow'
import styles from './GroupMembers.module.css'

/** Ученики группы в админке: кто, с какой почтой, что ему открыто; добавить, поправить, посмотреть. */
export function GroupMembers() {
  const { id } = useDocumentInfo()
  const [members, setMembers] = useState<MemberRow[] | null>(null)
  const [error, setError] = useState('')
  const [CreateDrawer, CreateToggler, { closeDrawer }] = useDocumentDrawer({
    collectionSlug: 'group-members',
  })

  const load = useCallback(async () => {
    try {
      const reply = await adminCall<{ members: MemberRow[] }>('/api/admin/cabinet', {
        action: 'members',
        id: Number(id),
      })
      setMembers(reply.members)
      setError('')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Не получилось загрузить учеников.')
    }
  }, [id])

  useEffect(() => {
    if (id) load()
  }, [id, load])

  if (!id) return <p className={styles.note}>Сохраните группу — появятся уроки и ученики.</p>
  const noEmail = members?.filter((member) => !member.email).length ?? 0
  return (
    <section className={styles.box} aria-label="Ученики группы">
      <div className={styles.top}>
        <h3 className={styles.title}>Ученики{members ? `: ${members.length}` : ''}</h3>
        <CreateToggler className={styles.add}>Добавить ученика</CreateToggler>
      </div>
      <CreateDrawer
        initialData={{ group: Number(id) }}
        redirectAfterCreate={false}
        onSave={() => {
          closeDrawer()
          load()
        }}
      />
      <p className={styles.note}>
        Кто оплатил курс или бронь на сайте, попадает сюда сам. Остальных добавьте кнопкой. Письма
        ученикам отсюда не уходят.
      </p>
      {noEmail > 0 && (
        <p className={styles.error}>
          Без почты: {noEmail}. Войти в кабинет они не смогут — нажмите на имя и впишите почту.
        </p>
      )}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {!members && !error && <p className={styles.note}>Загружаю…</p>}
      {members && members.length > 0 && (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">ФИО</th>
                <th scope="col">Почта и телефон</th>
                <th scope="col">Доступ</th>
                <th scope="col">До</th>
                <th scope="col">Сертификат</th>
                <th scope="col">Откуда</th>
                <th scope="col">Кабинет</th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <GroupMemberRow key={member.id} member={member} onSave={load} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
