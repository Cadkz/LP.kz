import type { Metadata } from 'next'
import { CenterDocuments } from '@/components/CenterDocuments/CenterDocuments'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { ReviewsView } from '@/components/ReviewsView/ReviewsView'
import { getReviewsPage, REVIEWS_STEP, type ReviewQuery } from '@/lib/reviews'
import { pageMetadata } from '@/lib/seo'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const slugParam = (value: string | string[] | undefined) =>
  typeof value === 'string' && /^[a-z0-9-]{1,90}$/.test(value) ? value : undefined

async function query(searchParams: Props['searchParams']): Promise<ReviewQuery> {
  const params = await searchParams
  const show = Number(params.show)
  return {
    program: slugParam(params.program),
    course: slugParam(params.course),
    sort: params.sort === 'long' ? 'long' : 'new',
    show: Number.isInteger(show) && show > REVIEWS_STEP ? Math.min(show, 1000) : REVIEWS_STEP,
  }
}

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { course } = await getReviewsPage(await query(searchParams))
  return pageMetadata({
    title: course ? `Отзывы о курсе «${course.title}»` : 'Отзывы слушателей',
    description:
      'Отзывы слушателей учебного центра «Лайн-Практик» о курсах AutoCAD, Revit, Civil 3D, ЛИРА, SCAD и сметному делу. Авторизованный учебный центр Autodesk, сертификат по окончании.',
    // Отбор по курсу и программе — та же страница: в поиске одна страница отзывов.
    path: '/reviews',
  })
}

/**
 * «Отзывы» (старый адрес /training/reviews/): отзывы слушателей с отбором по программе и курсу
 * (?program=, ?course=), ниже — документы центра: авторизация Autodesk и образец сертификата. Отзывы — админка «Отзывы».
 */
export default async function ReviewsPage({ searchParams }: Props) {
  const data = await getReviewsPage(await query(searchParams))
  return (
    <PageShell>
      <PageIntro
        title="Отзывы слушателей"
        lead="Что говорят инженеры, проектировщики и сметчики после курсов «Лайн-Практик». Публикуем как есть — правим только опечатки."
      />
      <ReviewsView data={data} />
      <CenterDocuments />
    </PageShell>
  )
}
