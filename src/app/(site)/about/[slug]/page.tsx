import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { InfoPage } from '@/components/InfoPage/InfoPage'
import { getPage } from '@/lib/pages'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const page = await getPage(slug)
  if (!page) return {}
  return pageMetadata({
    seo: page.seo,
    title: page.title,
    description: firstText(page.lead, bodyIntro(page.body)),
    path: `/about/${slug}`,
  })
}

/** Остальные текстовые страницы: /about/oferta, /about/requisites и т. п. (код страницы). */
export default async function InfoPageRoute({ params }: Props) {
  const { slug } = await params
  // «О центре» живёт по адресу /about, «Сертификация» — /certification: второй адрес не нужен.
  if (slug === 'about' || slug === 'certification') notFound()
  const page = await getPage(slug)
  if (!page) notFound()
  return <InfoPage page={page} />
}
