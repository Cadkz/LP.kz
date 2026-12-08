import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { InfoPage } from '@/components/InfoPage/InfoPage'
import { getPage } from '@/lib/pages'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage('certification')
  if (!page) return {}
  return pageMetadata({
    seo: page.seo,
    title: page.title,
    description: firstText(page.lead, bodyIntro(page.body)),
    path: '/certification',
  })
}

/**
 * «Сертификация Autodesk ACP и ACE» (08.12.2026, вместо поддомена certification.l-p.kz) —
 * страница с кодом certification в «Страницах сайта». Это не курс: в каталог не кладём.
 */
export default async function CertificationPage() {
  const page = await getPage('certification')
  if (!page) notFound()
  return <InfoPage page={page} />
}
