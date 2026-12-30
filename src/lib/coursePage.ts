import { cache } from 'react'
import { isAutodeskCourse } from '@/domain/autodesk.mjs'
import { whatsappLink, whatsappMessage } from '@/domain/courseWhatsapp.mjs'
import { isInstallmentQuestion } from '@/domain/installmentAnswer.mjs'
import type { Course } from '../../payload-types'
import type { CourseCard } from './catalog'
import { getContacts } from './contacts'
import { cms } from './payload'
import { type Picture, toPicture } from './pictures'
import { countReviews } from './reviews'

/** Образец сертификата слушателя (размытые данные) — `public/images/certificates`. */
const CERTIFICATE_SAMPLE: Picture = {
  url: '/images/certificates/lp-certificate-sample.webp',
  alt: 'Образец сертификата учебного центра «Лайн-Практик» о прохождении курса',
  width: 1144,
  height: 810,
}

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
export type Faq = {
  question: string
  answer: string
  /** Общий вопрос о рассрочке: ответ — про этот курс (InstallmentAnswer). */
  installment?: boolean
}
export type Step = {
  title: string
  text: string
  /** Текст для очной группы; нет — общий. */
  offline?: string | null
}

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
    return title && text ? [{ title, text, offline: nonEmpty(row.textOffline) || null }] : []
  })
  // Своя картинка из админки, иначе — образец сертификата из файлов сайта (тот же, что на /reviews):
  // загружать его в «Медиа» не нужно (решение 08.12.2026).
  const certificateImage: Picture =
    toPicture(doc.certificateImage, 'Образец сертификата') ?? CERTIFICATE_SAMPLE
  return {
    howItWorks: shown ? howItWorks : [],
    certificate: shown
      ? {
          text: nonEmpty(doc.certificateText),
          /** Курсы по программам Autodesk — свой документ (центр, 30.12.2026). */
          autodesk: nonEmpty(doc.certificateTextAutodesk),
          image: certificateImage,
        }
      : null,
    faq: shown
      ? toFaq(doc.faq).map((row) => ({ ...row, installment: isInstallmentQuestion(row.question) }))
      : [],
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

/** Общие вопросы о группе — не для курса в записи: «Пропущу занятие», «Не подходят даты». */
const ABOUT_GROUP = /пропущ|даты|дата|групп/iu

type CommonCertificate = Awaited<ReturnType<typeof getCommonBlocks>>['certificate']

/** Сертификат этого курса: у курсов по программам Autodesk — текст о сертификате Autodesk. */
export function courseCertificate(
  course: { title: string; software?: (number | { title: string })[] | null },
  common: CommonCertificate,
) {
  if (!common) return null
  const software = (course.software ?? []).flatMap((s) => (typeof s === 'object' ? [s.title] : []))
  const autodesk = isAutodeskCourse(course.title, software)
  return {
    text: (autodesk && common.autodesk) || common.text,
    image: common.image,
    autodesk,
  }
}

/** Сообщение в WhatsApp со страницы ваучера: курса и старта у него нет. */
const EXAM_MESSAGE = 'Здравствуйте! Вопрос о ваучере: {курс}.'

/**
 * Всё для блоков страницы курса. У курса в записи — без текстов о живых занятиях и группе; у ваучера на
 * экзамен (аудит 28.12.2026, № 22) — ни занятий, ни вопросов о них, ни сертификата после курса.
 */
export async function getCourseBlocks(doc: Course, card: CourseCard) {
  const [common, { reviews, total }, reviewsAll, contacts] = await Promise.all([
    getCommonBlocks(),
    courseReviews(doc.id),
    countReviews(),
    getContacts(),
  ])
  const message = whatsappMessage(card.exam ? EXAM_MESSAGE : common.whatsappText, {
    course: doc.title,
    start: card.next?.period ?? null,
  })
  return {
    outcome: nonEmpty(doc.outcome) || null,
    audience: (doc.audience ?? []).flatMap((row) =>
      nonEmpty(row.title) ? [{ title: nonEmpty(row.title), text: nonEmpty(row.text) }] : [],
    ),
    skills: (doc.skills ?? []).flatMap((row) => (nonEmpty(row.text) ? [nonEmpty(row.text)] : [])),
    faq: [
      ...toFaq(doc.faq),
      ...(card.exam
        ? []
        : common.faq.filter((row) => !card.recorded || !ABOUT_GROUP.test(row.question))),
    ],
    howItWorks: card.recorded || card.exam ? [] : common.howItWorks,
    certificate: card.exam ? null : courseCertificate(doc, common.certificate),
    reviews,
    reviewsTotal: total,
    reviewsAll,
    whatsapp: whatsappLink(contacts.whatsappHref, message),
  }
}

export type CourseBlocks = Awaited<ReturnType<typeof getCourseBlocks>>
