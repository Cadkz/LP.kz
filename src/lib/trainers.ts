import type { Course } from '../../payload-types'
import { shortCourseTitle } from '../domain/courseTitle.mjs'
import { getCatalog, getLaunches } from './catalog'
import {
  COURSE_LINK_FIELDS,
  type ListTrainer,
  TRAINER_FIELDS,
  TRAINER_PHOTO_FIELDS,
} from './listFields'
import { cms } from './payload'
import { toPicture } from './pictures'

/** Фото тренера: своё из «Медиа», иначе со старого сайта (пока картинки не переехали). */
export type Photo = {
  url: string
  alt: string
  /** Приблизить лицо в карточках и строках (поле «Кадр фото»). */
  zoom: ListTrainer['photoZoom']
}

export function trainerPhoto(
  trainer: Pick<ListTrainer, 'title' | 'photo' | 'photoUrl' | 'photoZoom'>,
): Photo | null {
  const zoom = trainer.photoZoom ?? null
  const own = toPicture(trainer.photo, trainer.title)
  if (own) return { url: own.url, alt: own.alt, zoom }
  return trainer.photoUrl ? { url: trainer.photoUrl, alt: trainer.title, zoom } : null
}

export type TrainerCardData = {
  slug: string
  title: string
  position: string | null
  /** «Опыт — коротко для карточки» из админки. */
  experience: string | null
  /** Что ведёт: короткие названия опубликованных курсов тренера (до трёх). */
  teaches: string | null
  photo: Photo | null
  /** Программы, по которым ведёт курсы: Revit, AutoCAD… */
  programs: string[]
  /** Ближайшая группа тренера, на которую можно записаться: «11–26 января 2027». */
  next: string | null
}

/** Короткие названия курсов тренера для карточки (нужна глубина, где курсы — объекты). */
function teaches(trainer: ListTrainer) {
  const titles = (trainer.courses ?? [])
    .filter((c): c is Course => typeof c === 'object' && c.status === 'published')
    .map((c) => shortCourseTitle(c.title, c.shortTitle))
  return titles.length ? titles.slice(0, 3).join(' · ') : null
}

export function trainerCard(trainer: ListTrainer): TrainerCardData {
  return {
    slug: trainer.slug ?? String(trainer.id),
    title: trainer.title,
    position: trainer.position ?? null,
    experience: trainer.experience?.trim() || null,
    teaches: teaches(trainer),
    photo: trainerPhoto(trainer),
    programs: [],
    next: null,
  }
}

/** Фото тренеров по адресу — для строк расписания (18.12.2026); без резюме и курсов. */
export async function getTrainerPhotos(): Promise<Map<string, Photo>> {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'trainers',
    where: { status: { equals: 'published' } },
    pagination: false,
    depth: 1,
    select: TRAINER_PHOTO_FIELDS,
  })
  return new Map(
    docs.flatMap((doc) => {
      const photo = doc.slug ? trainerPhoto(doc) : null
      return doc.slug && photo ? [[doc.slug, photo] as const] : []
    }),
  )
}

/**
 * Опубликованные тренеры: сначала те, у кого скоро группа (чья раньше — выше), затем остальные по
 * алфавиту (18.12.2026). Программы — по курсам тренера.
 */
export async function getTrainers(): Promise<TrainerCardData[]> {
  const payload = await cms()
  const [catalog, launches] = await Promise.all([
    getCatalog(),
    getLaunches({ trainer: { exists: true } }),
  ])
  const programOf = new Map(catalog.courses.map((course) => [course.id, course.program]))
  const open = launches.filter((launch) => launch.state === 'sale' || launch.state === 'reserve')
  const { docs } = await payload.find({
    collection: 'trainers',
    where: { status: { equals: 'published' } },
    sort: 'title',
    pagination: false,
    depth: 1,
    select: TRAINER_FIELDS,
    populate: { courses: COURSE_LINK_FIELDS },
  })
  return docs
    .map((doc) => {
      const card = trainerCard(doc)
      const launch = open.find((item) => item.trainer?.slug === card.slug)
      const programs = (doc.courses ?? []).flatMap(
        (course) => programOf.get(typeof course === 'object' ? course.id : course) ?? [],
      )
      return {
        card: { ...card, programs: [...new Set(programs)], next: launch?.period ?? null },
        start: launch?.start ?? '9999',
      }
    })
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(({ card }) => card)
}

/** Тренер для страницы резюме с опубликованными курсами. */
export async function getTrainer(slug: string) {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'trainers',
    where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
    limit: 1,
    depth: 1,
    populate: { courses: COURSE_LINK_FIELDS },
  })
  const trainer = docs[0]
  if (!trainer) return null
  const courses = (trainer.courses ?? [])
    .filter((c): c is Course => typeof c === 'object' && c.status === 'published' && !!c.slug)
    .map((c) => ({ id: c.id, slug: c.slug ?? '', title: c.title }))
  return { trainer, card: trainerCard(trainer), courses }
}

/** Тренер с таким адресом есть, но карточка выключена («Активность: Нет»). */
export async function isTrainerOff(slug: string) {
  const payload = await cms()
  const { totalDocs } = await payload.count({
    collection: 'trainers',
    where: { and: [{ slug: { equals: slug } }, { status: { not_equals: 'published' } }] },
  })
  return totalDocs > 0
}
