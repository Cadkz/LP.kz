import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { NewsView } from '@/components/NewsView/NewsView'
import { mentionedCourses } from '@/domain/newsCourses.mjs'
import { getCatalog } from '@/lib/catalog'
import { getNews, getNewsItem } from '@/lib/news'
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

/** Сколько ближайших стартов показать рядом с новостью не о курсе. */
const NEAREST = 4

export default async function NewsItemPage({ params }: Props) {
  const { slug } = await params
  const item = await getNewsItem(slug)
  if (!item) notFound()
  const [catalog, news] = await Promise.all([getCatalog(), getNews(4)])
  const courses = mentionedCourses(
    [item.title, item.excerpt ?? '', item.body ?? ''],
    catalog.courses,
  )
  const nearest = catalog.courses
    .filter((course) => course.next?.state === 'sale')
    .sort((a, b) => (a.next?.start ?? '').localeCompare(b.next?.start ?? ''))
  return (
    <>
      <JsonLd data={newsJsonLd(item)} />
      <JsonLd
        data={breadcrumbsJsonLd([
          { name: 'Новости', path: '/news' },
          { name: item.title, path: `/news/${item.slug}` },
        ])}
      />
      <NewsView
        item={item}
        courses={courses}
        nearest={nearest.slice(0, NEAREST)}
        more={news.filter((other) => other.slug !== item.slug).slice(0, 3)}
      />
    </>
  )
}
