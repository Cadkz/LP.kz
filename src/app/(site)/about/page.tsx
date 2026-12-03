import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { InfoPage } from '@/components/InfoPage/InfoPage'
import { getPage } from '@/lib/pages'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage('about')
  if (!page) return {}
  return pageMetadata({
    seo: page.seo,
    title: page.title,
    description: firstText(page.lead, bodyIntro(page.body)),
    path: '/about',
  })
}

/** «О центре» — страница с кодом about в «Страницах сайта». */
export default async function AboutPage() {
  const page = await getPage('about')
  if (!page) notFound()
  return <InfoPage page={page} />
}
