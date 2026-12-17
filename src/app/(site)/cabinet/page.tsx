import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CabinetCourses } from '@/components/CabinetCourses/CabinetCourses'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetLogin } from '@/components/CabinetLogin/CabinetLogin'
import { CabinetSignup } from '@/components/CabinetSignup/CabinetSignup'
import { CabinetWelcome } from '@/components/CabinetWelcome/CabinetWelcome'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { coursesOf, ordersOf } from '@/lib/cabinet/sections'
import { consentPoints, knownName } from '@/lib/cabinet/students'
import { cabinetOpen, getNewcomer, getViewer, type Viewer } from '@/lib/cabinet/viewer'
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
        <PageIntro title="Ещё один шаг" />
        <CabinetSignup email={email} knownName={name} points={points} />
      </PageShell>
    )
  }
  const contacts = await getContacts()
  return (
    <PageShell>
      <PageIntro
        title="Личный кабинет"
        lead="Здесь ваши курсы: занятия в Zoom, записи уроков, заказы и сертификаты."
      />
      <CabinetLogin phone={contacts.callPhone} />
    </PageShell>
  )
}

async function Welcome({ viewer, newcomer }: { viewer: Viewer; newcomer: boolean }) {
  const [launches, contacts, orders] = await Promise.all([
    getLaunches({ course: { exists: true } }),
    getContacts(),
    ordersOf(viewer.subject),
  ])
  return (
    <CabinetWelcome
      launches={launches
        .filter((launch) => launch.course && launch.state === 'sale')
        .slice(0, NEXT_GROUPS)}
      newcomer={newcomer}
      orders={orders}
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
  const courses = await coursesOf(viewer.subject)
  const ahead = courses.some((course) => course.phase === 'running' || course.phase === 'soon')
  return (
    <CabinetFrame viewer={viewer} active="courses">
      <CabinetCourses courses={courses} />
      {!ahead && <Welcome viewer={viewer} newcomer={courses.length === 0} />}
    </CabinetFrame>
  )
}
