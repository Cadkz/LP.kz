import type { Course, Review, Trainer } from '../../payload-types'
import { coverSrc, isCover, pickCover } from '../domain/courseCover.mjs'
import { shortCourseTitle } from '../domain/courseTitle.mjs'
import { defaultStats } from '../domain/homeStats.mjs'
import type { getCatalog } from './catalog'
import { COURSE_LINK_FIELDS, TRAINER_FIELDS } from './listFields'
import { cms } from './payload'
import { type TrainerCardData, trainerCard, trainerPhoto } from './trainers'

/** Первый экран по умолчанию — пока в админке «Главная страница» пусто (решение 15.12.2026). */
const HERO = {
  title: 'Освойте программы для\u00a0своей профессии',
  lead: 'Практические курсы по проектированию, расчётам, 3D-технологиям, сметному делу и 1С. С тренером в группе — очно в Астане или онлайн.',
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
  /** Модель направления без фона (scripts/hero-models.py); у загруженной картинки — сама картинка. */
  image: string
  /** true — модель вырезана, стоит прямо на фоне страницы; false — картинка в рамке. */
  cutout: boolean
  /** Программы темы (по числу курсов, до трёх): «Revit · AutoCAD · nanoCAD». */
  programs: string[]
  /** Ближайший старт по направлению, на который можно записаться. */
  next: { title: string; period: string; href: string } | null
}

export type HomeReview = {
  id: number
  name: string
  role: string | null
  text: string
  course: { slug: string; title: string } | null
}

/** Обложка из набора (/images/covers/7.webp) → та же модель без фона (/images/hero-models/7.webp). */
function heroModel(image: string) {
  const cutout = /^\/images\/covers\/[^/]+$/.test(image)
  return { image: cutout ? image.replace('/covers/', '/hero-models/') : image, cutout }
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
    // Даты — строки ГГГГ-ММ-ДД…, сравниваются как текст.
    const next = courses
      .flatMap((course) => (course.next ? [{ course, launch: course.next }] : []))
      .sort((a, b) => a.launch.start.localeCompare(b.launch.start))[0]
    const tally = new Map<string, number>()
    for (const course of courses) {
      if (course.program) tally.set(course.program, (tally.get(course.program) ?? 0) + 1)
    }
    const programs = [...tally.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name]) => name)
    return [
      {
        slug: topic.slug ?? String(topic.id),
        title: topic.title,
        count: courses.length,
        ...heroModel(image),
        programs,
        next: next
          ? {
              title: next.course.shortTitle,
              period: next.launch.period,
              href: `/courses/${next.course.slug}`,
            }
          : null,
      },
    ]
  })
}

export function toReview(doc: Review): HomeReview {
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
    select: TRAINER_FIELDS,
    populate: { courses: COURSE_LINK_FIELDS },
  })
  const withPhoto = docs.filter((doc) => trainerPhoto(doc))
  return (withPhoto.length ? withPhoto : docs).slice(0, TRAINERS_DEFAULT).map(trainerCard)
}

export type HomeStat = { value: string; label: string }

/** Цифры центра: из админки; пусто — по умолчанию (src/domain/homeStats.mjs), тренеры — с сайта. */
async function homeStats(rows: { value: string; label: string }[]): Promise<HomeStat[]> {
  const filled = rows.flatMap((row) => {
    const value = nonEmpty(row.value)
    const label = nonEmpty(row.label)
    return value && label ? [{ value, label }] : []
  })
  if (filled.length) return filled
  const payload = await cms()
  const { totalDocs } = await payload.count({
    collection: 'trainers',
    where: { status: { equals: 'published' } },
  })
  const year = Number(
    new Intl.DateTimeFormat('ru', { timeZone: 'Asia/Almaty', year: 'numeric' }).format(new Date()),
  )
  return defaultStats(year, totalDocs)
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
    populate: { courses: COURSE_LINK_FIELDS },
  })
  return docs.map(toReview)
}

/** Блоки главной из админки «Главная страница»: первый экран, обучение сотрудников, тренеры, отзывы. */
export async function getHomeBlocks() {
  const payload = await cms()
  const doc = await payload.findGlobal({
    slug: 'home-page',
    depth: 2,
    populate: { courses: COURSE_LINK_FIELDS, trainers: TRAINER_FIELDS },
  })
  const points = (doc.corporatePoints ?? []).flatMap((point) => nonEmpty(point.text) ?? [])
  const [trainers, reviews, stats] = await Promise.all([
    homeTrainers(doc.trainers ?? []),
    homeReviews(doc.reviews ?? []),
    homeStats(doc.stats ?? []),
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
    stats,
  }
}
