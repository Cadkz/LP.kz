import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackLink } from '@/components/BackLink/BackLink'
import { BodyText } from '@/components/BodyText/BodyText'
import { NewsCourses } from '@/components/NewsCourses/NewsCourses'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { mentionedCourses } from '@/domain/newsCourses.mjs'
import { getCatalog } from '@/lib/catalog'
import { getNewsItem } from '@/lib/news'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const item = await getNewsItem(slug)
  if (!item) return {}
  return pageMetadata({
    seo: item.seo,
    title: item.title,
    description: firstText(item.excerpt, bodyIntro(item.body)),
    path: `/news/${item.slug}`,
  })
}

export default async function NewsItemPage({ params }: Props) {
  const { slug } = await params
  const item = await getNewsItem(slug)
  if (!item) notFound()
  const catalog = await getCatalog()
  const courses = mentionedCourses(
    [item.title, item.excerpt ?? '', item.body ?? ''],
    catalog.courses,
  )
  return (
    <PageShell>
      <PageIntro
        title={item.title}
        lead={item.excerpt}
        meta={item.date && <time dateTime={item.dateIso ?? undefined}>{item.date}</time>}
      />
      <BodyText markup={item.body} />
      <NewsCourses courses={courses} />
      <BackLink href="/news">Все новости</BackLink>
    </PageShell>
  )
}
