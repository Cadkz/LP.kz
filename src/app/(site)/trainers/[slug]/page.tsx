import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import { TrainerView } from '@/components/TrainerView/TrainerView'
import { bodyIntro, firstText, pageMetadata } from '@/lib/seo'
import { getTrainer } from '@/lib/trainers'

type Props = { params: Promise<{ slug: string }> }

/** Тренер один раз на запрос: и для метаданных, и для страницы. */
const load = cache(getTrainer)

/**
 * Описание тренера для поиска: должность и квалификация, курсы, которые ведёт; ничего нет —
 * начало резюме.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await load((await params).slug)
  if (!data) return {}
  const { trainer, courses } = data
  const facts = [trainer.position, trainer.qualification]
    .map((text) => text?.trim().replace(/[.\s]+$/, ''))
    .filter(Boolean)
  const taught = courses.length
    ? `Ведёт курсы: ${courses.map((course) => course.title).join(', ')}.`
    : null
  const description = [facts.length ? `${facts.join('. ')}.` : null, taught]
    .filter(Boolean)
    .join(' ')
  return pageMetadata({
    seo: trainer.seo,
    title: `${trainer.title}, тренер`,
    description: firstText(description, bodyIntro(trainer.resume)),
    path: `/trainers/${data.card.slug}`,
  })
}

/** Резюме тренера: фото, должность, квалификация, курсы, образование и опыт. */
export default async function TrainerPage({ params }: Props) {
  const data = await load((await params).slug)
  if (!data) notFound()
  return <TrainerView data={data} />
}
