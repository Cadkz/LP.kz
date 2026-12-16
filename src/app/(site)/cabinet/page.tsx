import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CabinetCourses } from '@/components/CabinetCourses/CabinetCourses'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { CabinetLogin } from '@/components/CabinetLogin/CabinetLogin'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { loadCourses } from '@/lib/cabinet/data'
import { hasOrders } from '@/lib/cabinet/orders'
import { cabinetEnabled, getViewer } from '@/lib/cabinet/viewer'
import { getContacts } from '@/lib/contacts'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Личный кабинет',
  robots: { index: false, follow: false },
}

/** Личный кабинет: вошёл — «Мои курсы», нет — вход по почте. Выключен — страницы нет. */
export default async function CabinetPage() {
  const viewer = await getViewer()
  if (!viewer) {
    if (!(await cabinetEnabled())) notFound()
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
  const payload = await cms()
  const [courses, orders] = await Promise.all([
    loadCourses(payload, viewer.subject),
    hasOrders(payload, viewer.subject),
  ])
  return (
    <CabinetFrame viewer={viewer} active="courses" orders={orders}>
      <CabinetCourses courses={courses} orders={orders} />
    </CabinetFrame>
  )
}
