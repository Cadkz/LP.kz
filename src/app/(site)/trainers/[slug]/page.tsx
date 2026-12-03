import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { TrainerView } from '@/components/TrainerView/TrainerView'
import { pageMetadata } from '@/lib/seo'
import { getTrainer } from '@/lib/trainers'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await getTrainer((await params).slug)
  if (!data) return {}
  return pageMetadata({
    title: data.trainer.title,
    description: [data.trainer.position, data.trainer.qualification].filter(Boolean).join('. '),
    path: `/trainers/${data.card.slug}`,
  })
}

/** Резюме тренера: фото, должность, квалификация, курсы, образование и опыт. */
export default async function TrainerPage({ params }: Props) {
  const data = await getTrainer((await params).slug)
  if (!data) notFound()
  return <TrainerView data={data} />
}
