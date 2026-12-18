import type { Metadata } from 'next'
import { ButtonLink } from '@/components/Button/Button'
import { CabinetEmails } from '@/components/CabinetEmails/CabinetEmails'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetPassword } from '@/components/CabinetPassword/CabinetPassword'
import { CabinetProfile } from '@/components/CabinetProfile/CabinetProfile'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { dateToDay } from '@/domain/launchSync.mjs'
import { requireViewer } from '@/lib/cabinet/viewer'
import styles from './page.module.css'

export const metadata: Metadata = {
  title: 'Профиль',
  robots: { index: false, follow: false },
}

/** Профиль ученика и его почты. У сотрудника в просмотре — только чтение. */
export default async function CabinetProfilePage() {
  const viewer = await requireViewer()
  const { student, subject } = viewer
  const example = subject.kind === 'example'
  const emails =
    subject.kind === 'email' ? subject.emails : example ? ['name@mail.kz'] : ['почты нет']
  return (
    <CabinetFrame viewer={viewer} active="profile">
      <PageIntro title="Профиль" />
      <div className={styles.forms}>
        <CabinetProfile
          disabled={viewer.preview}
          profile={{
            name: student?.name ?? (example ? 'Иванова Айгуль Сериковна' : ''),
            phone: student?.phone ?? '',
            city: student?.city ?? '',
            birthday: dateToDay(student?.birthday) || '',
            news: student?.news === true,
          }}
        />
        <div className={styles.column}>
          <CabinetEmails emails={emails} disabled={viewer.preview} />
          {subject.kind === 'email' && (
            <CabinetPassword
              email={subject.email}
              hasPassword={Boolean(student?.passwordSetAt)}
              disabled={viewer.preview}
            />
          )}
        </div>
      </div>
      <p className={styles.remove}>
        <ButtonLink href="/cabinet/help?about=delete" variant="text">
          Удалить мои данные
        </ButtonLink>
      </p>
    </CabinetFrame>
  )
}
