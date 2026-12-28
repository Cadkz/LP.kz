import type { Metadata } from 'next'
import { CabinetEmails } from '@/components/CabinetEmails/CabinetEmails'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetHelp } from '@/components/CabinetHelp/CabinetHelp'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { aboutOrder, HELP_TOPICS, helpTopic } from '@/domain/student.mjs'
import { ownOrder } from '@/lib/cabinet/orders'
import { requireViewer } from '@/lib/cabinet/viewer'
import { getContacts } from '@/lib/contacts'
import { cms } from '@/lib/payload'
import styles from '../profile/page.module.css'

export const metadata: Metadata = {
  title: 'Помощь с кабинетом',
  robots: { index: false, follow: false },
}

type Props = { searchParams: Promise<{ about?: string | string[]; order?: string | string[] }> }

/** «Не вижу свой курс» и другие обращения: сначала вторая почта, иначе — менеджер. */
export default async function CabinetHelpPage({ searchParams }: Props) {
  const viewer = await requireViewer()
  const { about, order: orderId } = await searchParams
  const topic = about ? helpTopic(about) : 'find'
  const { callPhone } = await getContacts()
  const { subject } = viewer
  const order =
    aboutOrder(topic) && typeof orderId === 'string'
      ? await ownOrder(await cms(), subject, Number(orderId))
      : null
  return (
    <CabinetFrame viewer={viewer} active="help">
      <PageIntro
        title={
          topic === 'find'
            ? 'Найдём ваш курс'
            : aboutOrder(topic)
              ? HELP_TOPICS[topic]
              : 'Помощь с кабинетом'
        }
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
        <CabinetHelp
          topic={topic}
          phone={viewer.student?.phone ?? ''}
          disabled={viewer.preview}
          order={
            order && {
              id: order.id,
              text: order.courses
                .map((course) => [course.title, course.when].filter(Boolean).join(', '))
                .join('; '),
            }
          }
        />
      </div>
    </CabinetFrame>
  )
}
