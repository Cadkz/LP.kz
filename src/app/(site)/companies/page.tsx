import type { Metadata } from 'next'
import { CompaniesView } from '@/components/CompaniesView/CompaniesView'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { cheapestSeat } from '@/domain/companySeat.mjs'
import { getCatalog, getLaunches } from '@/lib/catalog'
import { getCompaniesPage } from '@/lib/companies'
import { getContacts } from '@/lib/contacts'
import { coursePrograms } from '@/lib/searchHints'
import { breadcrumbsJsonLd, pageMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const page = await getCompaniesPage()
  return pageMetadata({
    seo: page.seo,
    title: page.title,
    description: page.lead,
    path: '/companies',
  })
}

/**
 * «Компаниям» (аудит 25.12.2026, № 35): раньше пункт меню вёл сразу на форму. Тексты — админка
 * «Компаниям», программы и цена места в ближайших группах — из каталога и расписания.
 */
export default async function CompaniesRoute() {
  const [page, catalog, launches, contacts] = await Promise.all([
    getCompaniesPage(),
    getCatalog(),
    getLaunches({ course: { exists: true } }),
    getContacts(),
  ])
  return (
    <>
      <JsonLd data={breadcrumbsJsonLd([{ name: page.title, path: '/companies' }])} />
      <CompaniesView
        page={page}
        programs={coursePrograms(catalog)}
        courses={catalog.courses.length}
        seatFrom={cheapestSeat(launches)}
        contacts={contacts}
      />
    </>
  )
}
