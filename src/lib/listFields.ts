import type { Course, Trainer } from '../../payload-types'

/**
 * Поля курса и тренера, которых хватает спискам: карточкам, расписанию, поиску (17.12.2026). Полную
 * запись — с программой курса или резюме — читает только страница этого курса или тренера. Раньше
 * каталог читался целиком на каждой странице (его берёт поле поиска в шапке): 2–6 МБ из базы за
 * просмотр, и бесплатная база Neon упёрлась в месячный лимит. Списку нужно новое поле — добавить
 * сюда. У связанных записей (COURSE_LINK_FIELDS, TRAINER_LINK_FIELDS) типы этого не проверяют: не
 * перечисленное поле придёт пустым.
 */
export const COURSE_FIELDS = {
  title: true,
  shortTitle: true,
  slug: true,
  status: true,
  featured: true,
  payNow: true,
  level: true,
  cover: true,
  summary: true,
  outcome: true,
  difference: true,
  duration: true,
  leader: true,
  formats: true,
  price: true,
  installment: true,
  topics: true,
  software: true,
} as const

/** Курс, на который ссылаются запуск, тренер или отзыв. */
export const COURSE_LINK_FIELDS = {
  title: true,
  shortTitle: true,
  slug: true,
  status: true,
  software: true,
  installment: true,
} as const

export const TRAINER_LINK_FIELDS = { title: true, slug: true, status: true } as const

/** Карточка тренера: без резюме. */
export const TRAINER_FIELDS = {
  title: true,
  slug: true,
  status: true,
  position: true,
  experience: true,
  photo: true,
  photoUrl: true,
  photoZoom: true,
  courses: true,
} as const

/** Фото тренера в строке расписания. */
export const TRAINER_PHOTO_FIELDS = {
  title: true,
  slug: true,
  photo: true,
  photoUrl: true,
  photoZoom: true,
} as const

/** Курс и тренер в списке: только эти поля и есть. */
export type ListCourse = Pick<Course, 'id' | keyof typeof COURSE_FIELDS>
export type ListTrainer = Pick<Trainer, 'id' | keyof typeof TRAINER_FIELDS>
