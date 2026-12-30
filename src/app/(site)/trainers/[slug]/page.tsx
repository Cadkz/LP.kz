import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { cache } from 'react'
import { JsonLd } from '@/components/JsonLd/JsonLd'
import { TrainerView } from '@/components/TrainerView/TrainerView'
import { getCatalog, getLaunches } from '@/lib/catalog'
import { getCoursesReviews } from '@/lib/reviews'
import {
  absoluteUrl,
  bodyIntro,
  breadcrumbsJsonLd,
  firstText,
  pageMetadata,
  SITE_NAME,
  siteUrl,
} from '@/lib/seo'
import { getTrainer, isTrainerOff } from '@/lib/trainers'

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
    .map((text) => text?.trim().replace(/[.:;,\s]+$/, ''))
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

type Data = NonNullable<Awaited<ReturnType<typeof getTrainer>>>

/** Тренер для поисковиков (schema.org Person): имя, должность, фото, где работает. */
function trainerJsonLd({ trainer, card }: Data) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: card.title,
    url: `${siteUrl()}/trainers/${card.slug}`,
    ...(trainer.position ? { jobTitle: trainer.position } : {}),
    ...(card.photo ? { image: absoluteUrl(card.photo.url) } : {}),
    worksFor: { '@type': 'EducationalOrganization', name: SITE_NAME, url: siteUrl() },
  }
}

/**
 * Резюме тренера: фото, должность, квалификация и две ближайшие группы, резюме, остальные группы,
 * отзывы о его курсах и курсы карточками.
 */
export default async function TrainerPage({ params }: Props) {
  const { slug } = await params
  const data = await load(slug)
  // Карточку выключили в админке — старая ссылка ведёт к остальным тренерам, а не на «Не найдено».
  if (!data && (await isTrainerOff(slug))) redirect('/trainers')
  if (!data) notFound()
  const [catalog, launches, reviews] = await Promise.all([
    getCatalog(),
    getLaunches({ trainer: { equals: data.trainer.id } }),
    getCoursesReviews(data.courses.map((course) => course.id)),
  ])
  const slugs = new Set(data.courses.map((course) => course.slug))
  const cards = catalog.courses
    .filter((course) => slugs.has(course.slug))
    // Сначала курсы с ближайшей датой, затем остальные — по алфавиту, как в каталоге.
    .sort((a, b) => (a.next?.start ?? '9999').localeCompare(b.next?.start ?? '9999'))
  return (
    <>
      <JsonLd data={trainerJsonLd(data)} />
      <JsonLd
        data={breadcrumbsJsonLd([
          { name: 'Тренеры', path: '/trainers' },
          { name: data.card.title, path: `/trainers/${data.card.slug}` },
        ])}
      />
      <TrainerView
        data={data}
        courses={cards}
        launches={launches.filter((launch) => launch.course && launch.state !== 'running')}
        reviews={reviews}
      />
    </>
  )
}
