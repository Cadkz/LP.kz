import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CabinetCourse } from '@/components/CabinetCourse/CabinetCourse'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { loadCourses } from '@/lib/cabinet/data'
import { hasOrders } from '@/lib/cabinet/orders'
import { requireViewer } from '@/lib/cabinet/viewer'
import { getContacts } from '@/lib/contacts'
import { cms } from '@/lib/payload'

export const metadata: Metadata = {
  title: 'Мой курс',
  robots: { index: false, follow: false },
}

/**
 * Курс ученика. Ищется только среди его собственных курсов: чужой или выдуманный номер в адресе
 * даёт одну и ту же страницу «не найдено».
 */
export default async function CabinetCoursePage({ params }: { params: Promise<{ id: string }> }) {
  const viewer = await requireViewer()
  const { id } = await params
  const payload = await cms()
  const [courses, orders] = await Promise.all([
    loadCourses(payload, viewer.subject),
    hasOrders(payload, viewer.subject),
  ])
  const course = courses.find((item) => String(item.id) === id)
  if (!course) notFound()
  const contacts = await getContacts()
  return (
    <CabinetFrame viewer={viewer} active="courses" orders={orders}>
      <CabinetCourse
        course={course}
        address={contacts.address ?? null}
        phone={contacts.callPhone}
      />
    </CabinetFrame>
  )
}
