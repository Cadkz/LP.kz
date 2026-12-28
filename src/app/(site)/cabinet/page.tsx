import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CabinetCourses } from '@/components/CabinetCourses/CabinetCourses'
import { CabinetEntry } from '@/components/CabinetEntry/CabinetEntry'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetLogin } from '@/components/CabinetLogin/CabinetLogin'
import { CabinetNote } from '@/components/CabinetNote/CabinetNote'
import { CabinetPerks } from '@/components/CabinetPerks/CabinetPerks'
import { CabinetSignup } from '@/components/CabinetSignup/CabinetSignup'
import { CabinetSteps } from '@/components/CabinetSteps/CabinetSteps'
import { CabinetWelcome } from '@/components/CabinetWelcome/CabinetWelcome'
import { PageShell } from '@/components/PageShell/PageShell'
import { awaitsPayment } from '@/lib/cabinet/orders'
import { coursesOf, ordersOf } from '@/lib/cabinet/sections'
import { consentPoints, knownName } from '@/lib/cabinet/students'
import {
  cabinetOpen,
  getNewcomer,
  getViewer,
  sessionClosed,
  type Viewer,
} from '@/lib/cabinet/viewer'
import { getLaunches } from '@/lib/catalog'
import { getContacts } from '@/lib/contacts'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Личный кабинет',
  robots: { index: false, follow: false },
}

/** Сколько ближайших групп предложить тому, у кого впереди нет занятий. */
const NEXT_GROUPS = 3

async function Entry() {
  const email = await getNewcomer()
  if (email) {
    const payload = await cms()
    const [name, points] = await Promise.all([knownName(payload, email), consentPoints(payload)])
    return (
      <PageShell>
        <CabinetEntry
          title="Ещё один шаг"
          lead="Почта подтверждена. Осталось имя для сертификата и пароль для входа."
          about={<CabinetSteps />}
        >
          <CabinetSignup email={email} knownName={name} points={points} />
        </CabinetEntry>
      </PageShell>
    )
  }
  const [contacts, closed] = await Promise.all([getContacts(), sessionClosed()])
  return (
    <PageShell>
      <CabinetEntry
        title="Личный кабинет"
        lead="Занятия, записи уроков, сертификаты и заказы — в одном месте."
        about={<CabinetPerks />}
      >
        {closed && (
          <CabinetNote>
            <p>
              Вход на этом устройстве закрыт: кабинет открыли на двух других или сменили пароль.
              Войдите снова.
            </p>
          </CabinetNote>
        )}
        <CabinetLogin phone={contacts.callPhone} />
      </CabinetEntry>
    </PageShell>
  )
}

async function Welcome({ viewer, newcomer }: { viewer: Viewer; newcomer: boolean }) {
  const [launches, contacts, orders, waiting] = await Promise.all([
    getLaunches({ course: { exists: true } }),
    getContacts(),
    ordersOf(viewer.subject),
    awaitsPayment(await cms(), viewer.subject),
  ])
  return (
    <CabinetWelcome
      launches={launches
        .filter((launch) => launch.course && launch.state === 'sale')
        .slice(0, NEXT_GROUPS)}
      newcomer={newcomer}
      orders={orders}
      waiting={waiting}
      whatsapp={contacts.whatsappHref}
    />
  )
}

/** Личный кабинет: вошёл — «Мои курсы», нет — вход или регистрация. Выключен — страницы нет. */
export default async function CabinetPage() {
  const viewer = await getViewer()
  if (!viewer) {
    if (!(await cabinetOpen())) notFound()
    return <Entry />
  }
  const courses = await coursesOf(viewer)
  const ahead = courses.some((course) => course.phase === 'running' || course.phase === 'soon')
  return (
    <CabinetFrame viewer={viewer} active="courses">
      <CabinetCourses courses={courses} />
      {!ahead && <Welcome viewer={viewer} newcomer={courses.length === 0} />}
    </CabinetFrame>
  )
}
