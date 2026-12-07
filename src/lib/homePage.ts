import type { Course, Review, Trainer } from '../../payload-types'
import { coverSrc, isCover, pickCover } from '../domain/courseCover.mjs'
import { shortCourseTitle } from '../domain/courseTitle.mjs'
import type { getCatalog } from './catalog'
import { cms } from './payload'
import { type TrainerCardData, trainerCard, trainerPhoto } from './trainers'

/** Первый экран по умолчанию — пока в админке «Главная страница» пусто (черновик 08.12.2026). */
const HERO = {
  title: 'Учим работать в профессиональных программах',
  lead: 'Проектирование и BIM, расчёт конструкций, генпланы и изыскания, 3D-сканирование, сметы и 1С — очно в Астане или онлайн в Zoom, с практикующими тренерами и сертификатом после курса.',
}

/** Тексты по умолчанию для «Обучения сотрудников» — пока в админке «Главная страница» пусто. */
const CORPORATE = {
  title: 'Обучение сотрудников',
  text: 'Для компании от 5 человек соберём отдельную группу: даты и время — под ваш график, очно в Астане или онлайн в Zoom с тренером.',
  points: [
    'Отдельная группа для ваших сотрудников — от 5 человек',
    'Очно в учебном центре или онлайн в Zoom',
    'Расписание под ваш график — без отрыва от работы',
    'Сертификат каждому слушателю, счёт на организацию',
  ],
}

/** Сколько тренеров и отзывов, если в админке не выбраны. */
const TRAINERS_DEFAULT = 10
const REVIEWS_DEFAULT = 3

export type Direction = {
  slug: string
  title: string
  count: number
  image: string
}

export type HomeReview = {
  id: number
  name: string
  role: string | null
  text: string
  course: { slug: string; title: string } | null
}

const nonEmpty = (value: string | null | undefined) => value?.trim() || null

/**
 * Направления обучения: опубликованные «Темы курсов» по порядку, с числом курсов каталога.
 * Обложка — своя у темы, иначе картинка первого курса темы. Темы без курсов не показываем.
 */
export async function getDirections(catalog: Awaited<ReturnType<typeof getCatalog>>) {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'course-topics',
    where: { status: { equals: 'published' } },
    sort: 'order',
    pagination: false,
    depth: 0,
  })
  return docs.flatMap((topic): Direction[] => {
    const courses = catalog.courses.filter((course) => course.topics.includes(topic.id))
    if (!courses.length) return []
    const image = isCover(topic.cover)
      ? coverSrc(pickCover({ cover: topic.cover, title: topic.title }))
      : (courses[0]?.image ?? coverSrc(pickCover({ title: topic.title })))
    return [
      { slug: topic.slug ?? String(topic.id), title: topic.title, count: courses.length, image },
    ]
  })
}

function toReview(doc: Review): HomeReview {
  const course = doc.course && typeof doc.course === 'object' ? (doc.course as Course) : null
  return {
    id: doc.id,
    name: doc.name,
    role: [doc.position, doc.company].filter(Boolean).join(', ') || null,
    text: doc.text,
    course:
      course?.slug && course.status === 'published'
        ? { slug: course.slug, title: shortCourseTitle(course.title, course.shortTitle) }
        : null,
  }
}

const isTrainer = (value: number | Trainer): value is Trainer =>
  typeof value === 'object' && value.status === 'published'
const isReview = (value: number | Review): value is Review =>
  typeof value === 'object' && value.status === 'published'

/** Тренеры главной (лента): выбранные в админке; пусто — до 10 с фото (по алфавиту). */
async function homeTrainers(chosen: (number | Trainer)[]): Promise<TrainerCardData[]> {
  const picked = chosen.filter(isTrainer)
  if (picked.length) return picked.map(trainerCard)
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'trainers',
    where: { status: { equals: 'published' } },
    sort: 'title',
    pagination: false,
    depth: 1,
  })
  const withPhoto = docs.filter((doc) => trainerPhoto(doc))
  return (withPhoto.length ? withPhoto : docs).slice(0, TRAINERS_DEFAULT).map(trainerCard)
}

/** Отзывы главной: выбранные в админке; пусто — последние (по «Порядку»). */
async function homeReviews(chosen: (number | Review)[]): Promise<HomeReview[]> {
  const picked = chosen.filter(isReview)
  if (picked.length) return picked.map(toReview)
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'reviews',
    where: { status: { equals: 'published' } },
    sort: '-received',
    limit: REVIEWS_DEFAULT,
    depth: 1,
  })
  return docs.map(toReview)
}

/** Блоки главной из админки «Главная страница»: первый экран, обучение сотрудников, тренеры, отзывы. */
export async function getHomeBlocks() {
  const payload = await cms()
  const doc = await payload.findGlobal({ slug: 'home-page', depth: 2 })
  const points = (doc.corporatePoints ?? []).flatMap((point) => nonEmpty(point.text) ?? [])
  const [trainers, reviews] = await Promise.all([
    homeTrainers(doc.trainers ?? []),
    homeReviews(doc.reviews ?? []),
  ])
  return {
    hero: {
      title: nonEmpty(doc.heroTitle) ?? HERO.title,
      lead: nonEmpty(doc.heroLead) ?? HERO.lead,
    },
    corporate: {
      title: nonEmpty(doc.corporateTitle) ?? CORPORATE.title,
      text: nonEmpty(doc.corporateText) ?? CORPORATE.text,
      points: points.length ? points : CORPORATE.points,
    },
    trainers,
    reviews,
  }
}
