import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CabinetDiplomas } from '@/components/CabinetDiplomas/CabinetDiplomas'
import { CabinetFrame } from '@/components/CabinetFrame/CabinetFrame'
import { diplomas } from '@/lib/cabinet/data'
import { coursesOf } from '@/lib/cabinet/sections'
import { requireViewer } from '@/lib/cabinet/viewer'

export const metadata: Metadata = {
  title: 'Сертификаты',
  robots: { index: false, follow: false },
}

/** Сертификаты ученика в одном месте. Нет ни одного — раздела нет. */
export default async function CabinetCertificatesPage() {
  const viewer = await requireViewer()
  const items = diplomas(await coursesOf(viewer.subject), viewer.student)
  if (!items.length) redirect('/cabinet')
  return (
    <CabinetFrame viewer={viewer} active="certificates">
      <CabinetDiplomas items={items} />
    </CabinetFrame>
  )
}
