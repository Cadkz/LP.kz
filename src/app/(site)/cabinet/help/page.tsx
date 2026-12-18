import type { Metadata } from 'next'
import { CabinetEmails } from '@/components/CabinetEmails/CabinetEmails'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetHelp } from '@/components/CabinetHelp/CabinetHelp'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { helpTopic } from '@/domain/student.mjs'
import { requireViewer } from '@/lib/cabinet/viewer'
import { getContacts } from '@/lib/contacts'
import styles from '../profile/page.module.css'

export const metadata: Metadata = {
  title: 'Помощь с кабинетом',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ about?: string | string[] }> }

/** «Не вижу свой курс» и другие обращения: сначала вторая почта, иначе — менеджер. */
export default async function CabinetHelpPage({ searchParams }: Props) {
  const viewer = await requireViewer()
  const { about } = await searchParams
  const topic = about ? helpTopic(about) : 'find'
  const { callPhone } = await getContacts()
  const { subject } = viewer
  return (
    <CabinetFrame viewer={viewer} active="help">
      <PageIntro
        title={topic === 'find' ? 'Найдём ваш курс' : 'Помощь с кабинетом'}
        lead={
          topic === 'find'
            ? 'Записаны с другой почты — добавьте её. Почты уже нет или учились давно — напишите нам.'
            : null
        }
        meta={
          callPhone ? (
            <>
              Можно и позвонить: <a href={callPhone.href}>{callPhone.label}</a>
            </>
          ) : null
        }
      />
      <div className={styles.forms}>
        {topic === 'find' && (
          <CabinetEmails
            emails={subject.kind === 'email' ? subject.emails : []}
            disabled={viewer.preview}
          />
        )}
        <CabinetHelp topic={topic} phone={viewer.student?.phone ?? ''} disabled={viewer.preview} />
      </div>
    </CabinetFrame>
  )
}
