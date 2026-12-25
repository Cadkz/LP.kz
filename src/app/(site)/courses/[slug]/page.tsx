import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { cache } from 'react'
import { CourseView } from '@/components/CourseView/CourseView'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { getCourse, getProgramGroup, getSimilarCourses } from '@/lib/catalog'
import { getCourseBlocks } from '@/lib/coursePage'
import { courseJsonLd, courseMetadata } from '@/lib/courseSeo'
import { manualRedirectFor } from '@/lib/legacy'
import { cms } from '@/lib/payload'
import { breadcrumbsJsonLd } from '@/lib/seo'

type Props = { params: Promise<{ slug: string }> }

/** Курс один раз на запрос: и для метаданных, и для страницы. */
const load = cache(getCourse)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).slug)
  return data ? courseMetadata(data) : {}
}

/** Страница курса: условия, запуски, описание и программа, тренеры, отзывы, общие блоки, похожие курсы. */
export default async function CoursePage({ params }: Props) {
  const { slug } = await params
  const data = await load(slug)
  if (!data) {
    // Курс сняли с публикации, а адрес ведёт на другой (админка → «Перенаправления»).
    const target = await manualRedirectFor(await cms(), `/courses/${slug}`)
    if (target) permanentRedirect(target)
    notFound()
  }
  const [blocks, similar, nearest] = await Promise.all([
    getCourseBlocks(data.doc, data.card),
    getSimilarCourses(data.card),
    getProgramGroup(data.card),
  ])
  return (
    <>
      <JsonLd data={courseJsonLd(data)} />
      <JsonLd
        data={breadcrumbsJsonLd([
          { name: 'Каталог курсов', path: '/courses' },
          { name: data.card.shortTitle, path: `/courses/${data.card.slug}` },
        ])}
      />
      <CourseView data={data} blocks={blocks} similar={similar} nearest={nearest} />
    </>
  )
}
