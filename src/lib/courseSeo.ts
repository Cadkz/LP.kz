import type { Metadata } from 'next'
import { durationText } from '@/domain/duration.mjs'
import { courseTitle } from '@/domain/seoTitle.mjs'
import type { getCourse } from './catalog'
import { dayLabel, type Format } from './catalog'
import {
  absoluteUrl,
  bodyIntro,
  firstText,
  pageMetadata,
  SITE_NAME,
  shareImage,
  siteUrl,
} from './seo'

type CourseData = NonNullable<Awaited<ReturnType<typeof getCourse>>>

/** Как курс проходит: группы онлайн; очно — если такая группа есть. */
function formatsText(formats: Format[]) {
  if (formats.includes('online') && formats.includes('offline'))
    return 'Онлайн с тренером, есть группа очно в Астане'
  if (formats.includes('offline')) return 'Очно в Астане'
  if (formats.includes('online')) return 'Онлайн с тренером'
  return null
}

/**
 * Описание курса для поиска: сначала факты, которые видны в выдаче (формат, длительность,
 * ближайший старт), затем «Коротко для карточки» или начало описания. Обрезается до 160 знаков.
 */
export function courseDescription({ card, doc }: Pick<CourseData, 'card' | 'doc'>) {
  const facts = [
    formatsText(card.formats),
    durationText(card.duration),
    card.next ? `ближайший старт — ${dayLabel(card.next.start)}` : null,
  ].filter(Boolean)
  const about = firstText(card.summary, bodyIntro(doc.about), bodyIntro(doc.description))
  return [facts.length ? `${facts.join(', ')}.` : null, about].filter(Boolean).join(' ')
}

export function courseMetadata(data: CourseData): Metadata {
  return pageMetadata({
    seo: data.doc.seo,
    title: data.doc.title,
    fullTitle: courseTitle(data.doc.title, data.doc.shortTitle, data.card.formats),
    description: courseDescription(data),
    path: `/courses/${data.card.slug}`,
    image: shareImage(data.card.image),
  })
}

/**
 * Разметка курса для поисковиков (schema.org Course): название, описание, учебный центр, запуски
 * с датами, форматом и тренером, цена. С июня 2025 Google даты и цены курсов в выдаче не показывает
 * (Course Info убрали), но разметку по-прежнему читают поисковики и ИИ-помощники.
 */
export function courseJsonLd({ card, doc, launches, trainers, offer }: CourseData) {
  // Цена на странице — с наценкой рассрочки (решение 08.12); поисковикам — та же, что видит человек.
  const listPrice = (price: number) => (offer && price === offer.base ? offer.price : price)
  const url = `${siteUrl()}/courses/${card.slug}`
  const provider = { '@type': 'EducationalOrganization', name: SITE_NAME, url: siteUrl() }
  const instances = launches
    .filter((launch) => launch.state !== 'running')
    .slice(0, 10)
    .map((launch) => ({
      '@type': 'CourseInstance',
      courseMode: launch.format === 'offline' ? 'Onsite' : 'Online',
      startDate: launch.start,
      endDate: launch.end,
      ...(launch.format === 'offline'
        ? { location: { '@type': 'Place', name: SITE_NAME, address: 'Астана, Казахстан' } }
        : {}),
      ...(launch.trainer ? { instructor: { '@type': 'Person', name: launch.trainer.title } } : {}),
      ...(launch.price
        ? {
            offers: {
              '@type': 'Offer',
              category: 'Paid',
              price: listPrice(launch.price),
              priceCurrency: 'KZT',
              url,
            },
          }
        : {}),
    }))
  const fallbackInstance =
    !instances.length && card.formats.length
      ? [
          {
            '@type': 'CourseInstance',
            courseMode: card.formats.map((f) => (f === 'offline' ? 'Onsite' : 'Online')),
            ...(trainers[0] ? { instructor: { '@type': 'Person', name: trainers[0].title } } : {}),
          },
        ]
      : []
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: doc.title,
    description: firstText(doc.seo?.description, courseDescription({ card, doc })),
    url,
    inLanguage: 'ru',
    image: absoluteUrl(shareImage(card.image)),
    provider,
    ...(card.price
      ? {
          offers: {
            '@type': 'Offer',
            category: 'Paid',
            price: listPrice(card.price),
            priceCurrency: 'KZT',
            url,
          },
        }
      : {}),
    hasCourseInstance: [...instances, ...fallbackInstance],
  }
}
