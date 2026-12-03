import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { CourseView } from '@/components/CourseView/CourseView'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { getCourse } from '@/lib/catalog'
import { courseJsonLd, courseMetadata } from '@/lib/courseSeo'

type Props = { params: Promise<{ slug: string }> }

/** Курс один раз на запрос: и для метаданных, и для страницы. */
const load = cache(getCourse)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).slug)
  return data ? courseMetadata(data) : {}
}

/** Страница курса: условия, рассрочка, ближайшие запуски, описание и программа, тренеры. */
export default async function CoursePage({ params }: Props) {
  const data = await load((await params).slug)
  if (!data) notFound()
  return (
    <>
      <JsonLd data={courseJsonLd(data)} />
      <CourseView data={data} />
    </>
  )
}
