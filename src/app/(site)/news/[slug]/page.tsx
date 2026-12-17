import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { BackLink } from '@/components/BackLink/BackLink'
import { BodyText } from '@/components/BodyText/BodyText'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { NewsCourses } from '@/components/NewsCourses/NewsCourses'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { mentionedCourses } from '@/domain/newsCourses.mjs'
import { getCatalog } from '@/lib/catalog'
import { getNewsItem } from '@/lib/news'
import {
  absoluteUrl,
  bodyIntro,
  breadcrumbsJsonLd,
  firstText,
  pageMetadata,
  SHARE_IMAGE,
  SITE_NAME,
  siteUrl,
} from '@/lib/seo'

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
    image: item.cover?.url,
  })
}

type Item = NonNullable<Awaited<ReturnType<typeof getNewsItem>>>

/** Новость для поисковиков (schema.org NewsArticle): заголовок, дата, обложка, кто опубликовал. */
function newsJsonLd(item: Item) {
  const center = { '@type': 'EducationalOrganization', name: SITE_NAME, url: siteUrl() }
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: item.title,
    url: `${siteUrl()}/news/${item.slug}`,
    image: absoluteUrl(item.cover?.url ?? SHARE_IMAGE),
    inLanguage: 'ru',
    ...(item.dateIso ? { datePublished: item.dateIso } : {}),
    author: center,
    publisher: center,
  }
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
      <JsonLd data={newsJsonLd(item)} />
      <JsonLd
        data={breadcrumbsJsonLd([
          { name: 'Новости', path: '/news' },
          { name: item.title, path: `/news/${item.slug}` },
        ])}
      />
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
