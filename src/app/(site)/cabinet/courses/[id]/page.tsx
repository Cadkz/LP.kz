import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CabinetCourse } from '@/components/CabinetCourse/CabinetCourse'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { coursesOf } from '@/lib/cabinet/sections'
import { requireViewer } from '@/lib/cabinet/viewer'
import { getContacts } from '@/lib/contacts'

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
  const course = (await coursesOf(viewer.subject)).find((item) => item.id === id)
  if (!course) notFound()
  const contacts = await getContacts()
  return (
    <CabinetFrame viewer={viewer} active="courses">
      <CabinetCourse
        course={course}
        preview={viewer.preview}
        email={viewer.subject.kind === 'email' ? viewer.subject.email : ''}
        address={contacts.address ?? null}
        phone={contacts.callPhone}
      />
    </CabinetFrame>
  )
}
