import type { Course } from '../../payload-types'
import { shortCourseTitle } from '../domain/courseTitle.mjs'
import { COURSE_LINK_FIELDS, type ListTrainer, TRAINER_FIELDS } from './listFields'
import { cms } from './payload'
import { toPicture } from './pictures'

/** Фото тренера: своё из «Медиа», иначе со старого сайта (пока картинки не переехали). */
export type Photo = { url: string; alt: string }

export function trainerPhoto(trainer: ListTrainer): Photo | null {
  const own = toPicture(trainer.photo, trainer.title)
  if (own) return { url: own.url, alt: own.alt }
  return trainer.photoUrl ? { url: trainer.photoUrl, alt: trainer.title } : null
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
}

/** Короткие названия курсов тренера для карточки (нужна глубина, где курсы — объекты). */
function teaches(trainer: ListTrainer) {
  const titles = (trainer.courses ?? [])
    .filter((c): c is Course => typeof c === 'object' && c.status === 'published')
    .map((c) => shortCourseTitle(c.title, c.shortTitle))
  return titles.length ? titles.slice(0, 3).join(' · ') : null
}

/** Имя для карточек: «Габидулин Вилен Ринатович» → «Вилен Габидулин» (в админке — «Фамилия Имя Отчество»). */
export function trainerName(title: string) {
  const words = title.trim().split(/\s+/)
  return words.length >= 2 ? `${words[1]} ${words[0]}` : title
}

export function trainerCard(trainer: ListTrainer): TrainerCardData {
  return {
    slug: trainer.slug ?? String(trainer.id),
    title: trainer.title,
    position: trainer.position ?? null,
    experience: trainer.experience?.trim() || null,
    teaches: teaches(trainer),
    photo: trainerPhoto(trainer),
  }
}

/** Опубликованные тренеры по алфавиту. */
export async function getTrainers() {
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
  return docs.map(trainerCard)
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
    .map((c) => ({ slug: c.slug ?? '', title: c.title }))
  return { trainer, card: trainerCard(trainer), courses }
}
