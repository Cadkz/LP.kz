import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { CourseView } from '@/components/CourseView/CourseView'
import { getCourse } from '@/lib/catalog'
import { pageMetadata } from '@/lib/seo'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getCourse((await params).slug)
  if (!data) return {}
  return pageMetadata({
    seo: data.doc.seo,
    title: data.doc.title,
    description: data.doc.summary,
    path: `/courses/${data.card.slug}`,
  })
}

/** Страница курса: условия, рассрочка, ближайшие запуски, описание и программа, тренеры. */
export default async function CoursePage({ params }: Props) {
  const data = await getCourse((await params).slug)
  if (!data) notFound()
  return <CourseView data={data} />
}
