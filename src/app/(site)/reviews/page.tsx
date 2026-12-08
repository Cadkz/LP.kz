import type { Metadata } from 'next'
import { CenterDocuments } from '@/components/CenterDocuments/CenterDocuments'
import { PageIntro } from '@/components/PageIntro/PageIntro'
import { PageShell } from '@/components/PageShell/PageShell'
import { ReviewsView } from '@/components/ReviewsView/ReviewsView'
import { getReviewsPage } from '@/lib/reviews'
import { pageMetadata } from '@/lib/seo'

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> }

const courseParam = (value: string | string[] | undefined) =>
  typeof value === 'string' && /^[a-z0-9-]{1,90}$/.test(value) ? value : undefined

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const { current } = await getReviewsPage(courseParam((await searchParams).course))
  return pageMetadata({
    title: current ? `Отзывы о курсе «${current.title}»` : 'Отзывы слушателей',
    description:
      'Отзывы слушателей учебного центра «Лайн-Практик» о курсах AutoCAD, Revit, Civil 3D, ЛИРА, SCAD и сметному делу. Авторизованный учебный центр Autodesk, сертификат по окончании.',
    // Отбор по курсу — та же страница: в поиске одна страница отзывов.
    path: '/reviews',
  })
}

/**
 * «Отзывы» (старый адрес /training/reviews/): документы центра — авторизация Autodesk и образец
 * сертификата, затем отзывы слушателей с отбором по курсу (?course=). Отзывы — админка «Отзывы».
 */
export default async function ReviewsPage({ searchParams }: Props) {
  const data = await getReviewsPage(courseParam((await searchParams).course))
  return (
    <PageShell>
      <PageIntro
        overline={data.total ? `Отзывы · ${data.total}` : undefined}
        title="Отзывы слушателей"
        lead="Что говорят инженеры, проектировщики и сметчики после курсов «Лайн-Практик». Публикуем как есть — правим только опечатки."
      />
      <CenterDocuments />
      <ReviewsView data={data} />
    </PageShell>
  )
}
