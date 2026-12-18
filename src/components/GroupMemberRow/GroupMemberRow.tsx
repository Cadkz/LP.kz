'use client'

import { useDocumentDrawer } from '@payloadcms/ui'
import type { MemberRow } from '@/lib/cabinet/admin'
import { CertificateUpload } from '../CertificateUpload/CertificateUpload'
import styles from '../GroupMembers/GroupMembers.module.css'

/** Строка ученика в группе: имя открывает карточку рядом, справа — «Посмотреть как ученик». */
export function GroupMemberRow({ member, onSave }: { member: MemberRow; onSave: () => void }) {
  const [Drawer, Toggler, { closeDrawer }] = useDocumentDrawer({
    collectionSlug: 'group-members',
    id: member.id,
  })
  const done = () => {
    closeDrawer()
    onSave()
  }
  return (
    <tr>
      <td>
        <Toggler className={styles.open}>{member.name}</Toggler>
        {member.certificateName && (
          <div className={styles.muted}>В сертификат: {member.certificateName}</div>
        )}
        {member.survey && (
          <div>
            <a href={`/admin/collections/course-surveys/${member.survey}`}>Анкета слушателя</a>
          </div>
        )}
        <Drawer onSave={done} onDelete={done} redirectAfterDelete={false} />
      </td>
      <td>
        {member.email ?? <span className={styles.error}>Нет почты</span>}
        {member.phone && <div className={styles.muted}>{member.phone}</div>}
      </td>
      <td>{member.accessLabel}</td>
      <td>{member.until ?? '—'}</td>
      <td>
        <CertificateUpload member={member} onSave={onSave} />
      </td>
      <td>
        {member.order ? (
          <a href={`/admin/collections/orders/${member.order.id}`}>{member.order.number}</a>
        ) : (
          'Добавил сотрудник'
        )}
      </td>
      <td>
        <a href={`/api/admin/cabinet/view?member=${member.id}`} target="_blank" rel="noreferrer">
          Посмотреть как ученик
        </a>
      </td>
    </tr>
  )
}
