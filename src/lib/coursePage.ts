import { cache } from 'react'
import { whatsappLink, whatsappMessage } from '@/domain/courseWhatsapp.mjs'
import type { Course } from '../../payload-types'
import type { CourseCard } from './catalog'
import { getContacts } from './contacts'
import { cms } from './payload'
import { type Picture, toPicture } from './pictures'

/**
 * Блоки страницы курса вокруг условий и запусков (пачка 1, 04.12.2026): отзывы курса, «Для
 * кого», «Чему научитесь», общие «Как проходит обучение», сертификат, вопросы и ответы, ссылка
 * WhatsApp с готовым текстом. Общие тексты — «Страница курса — общие блоки»; без галочки «Тексты
 * проверены» их видит только тестовая копия.
 */

const isDemo = () => process.env.APP_MODE === 'demo'

export type Review = {
  id: number
  name: string
  position: string | null
  company: string | null
  text: string
}
export type Faq = { question: string; answer: string }
export type Step = { title: string; text: string }

/** Сколько отзывов курса показать сразу; остальные — под «Показать ещё». */
const REVIEWS_LIMIT = 24

const nonEmpty = (value: string | null | undefined) => (value ?? '').trim()

const toFaq = (rows: { question?: string | null; answer?: string | null }[] | null | undefined) =>
  (rows ?? []).flatMap((row) => {
    const question = nonEmpty(row.question)
    const answer = nonEmpty(row.answer)
    return question && answer ? [{ question, answer }] : []
  })

/** Общие блоки (один запрос на страницу). null — тексты не проверены и это рабочий сайт. */
export const getCommonBlocks = cache(async () => {
  const payload = await cms()
  const doc = await payload.findGlobal({ slug: 'course-page', depth: 1 })
  const shown = Boolean(doc.confirmed) || isDemo()
  const howItWorks: Step[] = (doc.howItWorks ?? []).flatMap((row) => {
    const title = nonEmpty(row.title)
    const text = nonEmpty(row.text)
    return title && text ? [{ title, text }] : []
  })
  const certificateImage: Picture | null = toPicture(doc.certificateImage, 'Образец сертификата')
  return {
    howItWorks: shown ? howItWorks : [],
    certificate:
      shown && (nonEmpty(doc.certificateText) || certificateImage)
        ? { text: nonEmpty(doc.certificateText), image: certificateImage }
        : null,
    faq: shown ? toFaq(doc.faq) : [],
    whatsappText: doc.whatsappText ?? null,
  }
})

/** Опубликованные отзывы курса, новые сверху. */
async function courseReviews(courseId: number) {
  const payload = await cms()
  const { docs, totalDocs } = await payload.find({
    collection: 'reviews',
    where: { and: [{ course: { equals: courseId } }, { status: { equals: 'published' } }] },
    sort: '-received',
    limit: REVIEWS_LIMIT,
    depth: 0,
  })
  const reviews: Review[] = docs.map((doc) => ({
    id: doc.id,
    name: doc.name,
    position: doc.position ?? null,
    company: doc.company ?? null,
    text: doc.text,
  }))
  return { reviews, total: totalDocs }
}

/** Всё для блоков страницы курса. */
export async function getCourseBlocks(doc: Course, card: CourseCard) {
  const [common, { reviews, total }, contacts] = await Promise.all([
    getCommonBlocks(),
    courseReviews(doc.id),
    getContacts(),
  ])
  const message = whatsappMessage(common.whatsappText, {
    course: doc.title,
    start: card.next?.period ?? null,
  })
  return {
    outcome: nonEmpty(doc.outcome) || null,
    audience: (doc.audience ?? []).flatMap((row) =>
      nonEmpty(row.title) ? [{ title: nonEmpty(row.title), text: nonEmpty(row.text) }] : [],
    ),
    skills: (doc.skills ?? []).flatMap((row) => (nonEmpty(row.text) ? [nonEmpty(row.text)] : [])),
    faq: [...toFaq(doc.faq), ...common.faq],
    howItWorks: common.howItWorks,
    certificate: common.certificate,
    reviews,
    reviewsTotal: total,
    whatsapp: whatsappLink(contacts.whatsappHref, message),
  }
}

export type CourseBlocks = Awaited<ReturnType<typeof getCourseBlocks>>
