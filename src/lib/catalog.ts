import type { Payload, Where } from 'payload'
import { cache } from 'react'
import type { Course, CourseTopic, Launch, Software, Trainer } from '../../payload-types'
import {
  bookingFee,
  bookingRefundable,
  coursePrice,
  forBuyer,
  installmentPlan,
  installmentRule,
} from '../domain/cart.mjs'
import { type ClosedGroup, closedGroup } from '../domain/closedGroup.mjs'
import { courseArtSrc } from '../domain/courseArt.mjs'
import { type CoverKey, coverSrc, pickCover } from '../domain/courseCover.mjs'
import { isExam, isRecordedCourse } from '../domain/courseKind.mjs'
import { astanaToday, dayText, periodText, timeText } from '../domain/courseSchedule.mjs'
import { correctQuery, levelWords, matchesSearch } from '../domain/courseSearch.mjs'
import { shortCourseTitle } from '../domain/courseTitle.mjs'
import { launchPrice, seatsLeft } from '../domain/launchOffer.mjs'
import {
  addMonths,
  courseAction,
  dateToDay,
  dayToDate,
  RESERVE_MONTHS,
  saleState,
} from '../domain/launchSync.mjs'
import { lessonWeekdays } from '../domain/lessonDays.mjs'
import {
  courseProfessions,
  PROFESSIONS,
  professionBySlug,
  professionInQuery,
  professionWords,
} from '../domain/professions.mjs'
import { programGroup } from '../domain/programGroup.mjs'
import { courseQuery } from '../domain/searchAnswers.mjs'
import { similarCourses } from '../domain/similarCourses.mjs'
import {
  COURSE_FIELDS,
  COURSE_LINK_FIELDS,
  type ListCourse,
  TRAINER_LINK_FIELDS,
} from './listFields'
import { cms } from './payload'
import { loadPaymentSettings, type PaymentSettings } from './paymentSettings'

/**
 * Данные страниц курсов, расписания и тренеров: курсы и запуски из базы (запуски приносит
 * таблица «Расписание курсов», src/lib/schedule.ts). Статус запуска и кнопка курса считаются
 * по дате (src/domain/launchSync.mjs): «Записаться», «Записаться в резерв», «Корпоративный запуск».
 */

export type Format = 'online' | 'offline'
/**
 * Формат группы — у её даты, а не у курса (аудит 25.12.2026, № 3): группы занимаются онлайн, очно — по
 * запросу и для компаний. Zoom в подписях не пишем (владелец, 25.12).
 */
export const FORMAT_LABELS: Record<Format, string> = {
  online: 'Онлайн',
  offline: 'Очно',
}

/** Формат одним словом — для строк, где мало места (подсказки поиска, мета карточки). */
export const FORMAT_SHORT: Record<Format, string> = { online: 'Онлайн', offline: 'Очно' }

export type Level = 'start' | 'working'
export const LEVEL_LABELS: Record<Level, string> = {
  start: 'С нуля',
  working: 'Продвинутый',
}

/** full — запись открыта, но мест нет (менеджер вписал 0 свободных мест у запуска). */
export type SaleState = 'sale' | 'reserve' | 'running' | 'full'
export type CourseActionKind = 'sale' | 'reserve' | 'corporate'

export type TrainerLink = { slug: string; title: string }

export type LaunchItem = {
  id: number
  code: string | null
  start: string
  end: string
  /** «1–14 декабря», «27 октября – 11 ноября». */
  period: string
  days: number | null
  /** «по будням», «ср, чт» — только если дни точно выходят из таблицы (lessonWeekdays). */
  weekdays: string | null
  time: string | null
  format: Format
  /**
   * Только тренер с опубликованной карточкой. Имя, которого на сайте нет (снятый тренер, новый человек
   * в Google-таблице), никуда не выводится: таблица не может вернуть его на сайт (30.12.2026).
   */
  trainer: TrainerLink | null
  /** Цена на сегодня (ранняя, если действует). */
  price: number | null
  /** Обычная цена, если сейчас действует ранняя; иначе null. */
  regularPrice: number | null
  /** До какого дня (ГГГГ-ММ-ДД) действует ранняя цена. */
  earlyUntil: string | null
  /** Свободных мест (вписал менеджер); null — не вписано. */
  seatsLeft: number | null
  /**
   * Цена для списков (каталог, расписание; 15.12.2026) — та же, что на странице курса и в корзине:
   * с наценкой рассрочки. Есть, только пока на запуск можно записаться или встать в резерв.
   */
  listPrice: number | null
  /** То же место для организации: без наценки рассрочки (forBuyer) — страница «Компаниям». */
  companyPrice: number | null
  /** По запуску есть рассрочка Kaspi. */
  installment: boolean
  /** Мест в группе (из таблицы «Макс. мест»), если известно. */
  seatsMax: number | null
  state: SaleState
  courseId: number | null
  /** shortTitle — для списков и карточек (без «Онлайн курс «…»»), title — полное. */
  course: { slug: string; title: string; shortTitle: string } | null
}

export type CourseCard = {
  id: number
  slug: string
  title: string
  /** Для карточек: «Короткое название» из админки или название без «Онлайн курс «…»». */
  shortTitle: string
  /** Метка программы на обложке карточки: первая программа (ПО) курса, текстом. */
  program: string | null
  summary: string | null
  duration: string | null
  price: number | null
  formats: Format[]
  topics: number[]
  software: number[]
  /** Ближайший запуск, на который можно записаться (или в резерв). */
  next: LaunchItem | null
  /** Записаться не на что, но группа была: заполнена или отменена (аудит 28.12.2026, № 19). */
  closed: ClosedGroup | null
  /** «Чем отличается» от похожих курсов — одной строкой, по программе (№ 17). */
  difference: string | null
  /** Ближайшая очная группа — для отбора «Очно» и поиска по слову «очно». */
  offline: LaunchItem | null
  /** Профессии курса (src/domain/professions.mjs), адресами. */
  professions: string[]
  /** Есть рассрочка Kaspi (у группы, на которую можно записаться) — для поиска по слову. */
  installment: boolean
  /** Кто ведёт курс (без групп — по карточкам тренеров), «Фамилия Имя Отчество». */
  trainers: string[]
  /** Курс в записи: групп, дат и занятий вживую нет. */
  recorded: boolean
  /** Не курс, а ваучер на экзамен: ни групп, ни дат, ни занятий (№ 22). */
  exam: boolean
  action: CourseActionKind
  featured: boolean
  /** Метка уровня на карточке: «С нуля» / «Продвинутый» (поле «Уровень» курса). */
  level: Level | null
  /** Галочка курса «Можно оплатить сразу»: в корзине — оплата без подтверждения менеджера. */
  payNow: boolean
  /** Картинка направления (public/images/covers). */
  cover: CoverKey
  /** Что показывать: своя картинка курса, если есть, иначе картинка направления. */
  image: string
}

/** Обложка программы или темы: из записи (глубина 1) или из карты по ID (каталог, глубина 0). */
function relCover(item: number | { id: number; cover?: unknown }, map: Map<number, unknown>) {
  return typeof item === 'object' ? (item.cover ?? null) : map.get(item)
}

/** Обложки программ и тем по ID — запасные для курсов без своей; названия программ — для метки. */
type CoverLookup = {
  software: Map<number, unknown>
  topics: Map<number, unknown>
  programs: Map<number, string>
  /** Адреса программ и тем по ID — для профессий. */
  softwareSlugs: Map<number, string>
  topicSlugs: Map<number, string>
}

const NO_COVERS: CoverLookup = {
  software: new Map(),
  topics: new Map(),
  programs: new Map(),
  softwareSlugs: new Map(),
  topicSlugs: new Map(),
}

/** Адреса программ или тем курса: из записи (глубина 1) или из карты по ID (каталог, глубина 0). */
const relSlugs = (
  values: (number | { id: number; slug?: string | null })[] | null | undefined,
  map: Map<number, string>,
) =>
  (values ?? []).flatMap((value) => (typeof value === 'object' ? value.slug : map.get(value)) ?? [])

const slugMap = (docs: { id: number; slug?: string | null }[]) =>
  new Map(docs.flatMap((doc) => (doc.slug ? [[doc.id, doc.slug] as const] : [])))

/** Метка программы на карточке: без «Autodesk» — его логотипа и имени на обложке не надо. */
function programLabel(
  item: number | { id: number; title?: string | null } | undefined,
  map: Map<number, string>,
) {
  if (item == null) return null
  const title = typeof item === 'object' ? item.title : map.get(item)
  return title?.replace(/^Autodesk\s+/i, '').trim() || null
}

/** Карта «ID → обложка» из справочника (программы или темы). */
function coverMap(docs: { id: number; cover?: unknown }[]) {
  return new Map(docs.map((doc) => [doc.id, doc.cover ?? null]))
}

const rel = <T extends { id: number }>(value: number | T | null | undefined): T | null =>
  value && typeof value === 'object' ? value : null

const relIds = (values: (number | { id: number })[] | null | undefined) =>
  (values ?? []).map((value) => (typeof value === 'number' ? value : value.id))

function trainerLink(value: Launch['trainer']): TrainerLink | null {
  const trainer = rel<Trainer>(value)
  return trainer?.slug && trainer.status === 'published'
    ? { slug: trainer.slug, title: trainer.title }
    : null
}

/** Настройки рассрочки и названия всех программ — чтобы посчитать цену запусков для списков. */
type Pricing = { settings: PaymentSettings; programs: Map<number, string> }

/** Один раз на страницу: каталог и расписание вместе не читают одно и то же дважды. */
const loadPricing = cache(async (payload: Payload): Promise<Pricing> => {
  const [settings, software] = await Promise.all([
    loadPaymentSettings(payload),
    payload.find({
      collection: 'software',
      pagination: false,
      depth: 0,
      select: { title: true },
    }),
  ])
  return { settings, programs: new Map(software.docs.map((doc) => [doc.id, doc.title])) }
})

/** Цена запуска для списков и есть ли рассрочка: правило то же, что у страницы курса и корзины. */
function listPrice(course: Course | null, state: SaleState, base: number | null, pricing: Pricing) {
  if (!base || !course || (state !== 'sale' && state !== 'reserve'))
    return { listPrice: null, companyPrice: null, installment: false }
  const rule = courseRule(course, base, pricing.settings, pricing.programs)
  const price = coursePrice(base, rule)
  return {
    listPrice: price.price,
    companyPrice: forBuyer(price, 'company').price,
    installment: Boolean(rule),
  }
}

function toLaunch(doc: Launch, today: string, pricing: Pricing): LaunchItem | null {
  const found = saleState(doc, today)
  if (found === 'hidden') return null
  const left = seatsLeft(doc.seatsFree)
  const state: SaleState = found === 'sale' && left === 0 ? 'full' : found
  const offer = launchPrice(doc, dateToDay(doc.earlyUntil), today)
  const course = rel<Course>(doc.course)
  const start = dateToDay(doc.start)
  const end = dateToDay(doc.end) || start
  return {
    id: doc.id,
    code: doc.code ?? null,
    start,
    end,
    period: periodText({ start, end } as never, today),
    days: doc.days ?? null,
    weekdays: lessonWeekdays({ start, end, days: doc.days ?? null }),
    time: doc.time ?? null,
    format: doc.format === 'offline' ? 'offline' : 'online',
    trainer: trainerLink(doc.trainer),
    price: offer.price,
    regularPrice: offer.regular,
    earlyUntil: offer.until,
    seatsLeft: left,
    ...listPrice(course, state, offer.price, pricing),
    seatsMax: doc.seatsMax && doc.seatsMax > 0 ? doc.seatsMax : null,
    state,
    courseId: course?.id ?? (typeof doc.course === 'number' ? doc.course : null),
    course:
      course?.slug && course.status === 'published'
        ? {
            slug: course.slug,
            title: course.title,
            shortTitle: shortCourseTitle(course.title, course.shortTitle),
          }
        : null,
  }
}

/** Запуски, видимые на сайте: не закончились, не отменены, есть в таблице. По дате начала. */
export async function getLaunches(where: Where = {}) {
  const payload = await cms()
  const today = astanaToday()
  const [{ docs }, pricing] = await Promise.all([
    payload.find({
      collection: 'launches',
      where: {
        and: [
          { end: { greater_than_equal: dayToDate(today) } },
          { status: { not_equals: 'cancelled' } },
          { missing: { not_equals: true } },
          where,
        ],
      },
      sort: 'start',
      pagination: false,
      depth: 1,
      populate: { courses: COURSE_LINK_FIELDS, trainers: TRAINER_LINK_FIELDS },
    }),
    loadPricing(payload),
  ])
  return docs.flatMap((doc) => {
    const item = toLaunch(doc, today, pricing)
    return item ? [item] : []
  })
}

/** Ближайший запуск для записи: сначала в продаже, иначе резерв. */
export function nextLaunch(launches: LaunchItem[]) {
  return (
    launches.find((launch) => launch.state === 'sale') ??
    launches.find((launch) => launch.state === 'reserve') ??
    null
  )
}

export function toCard(
  doc: ListCourse,
  launches: LaunchItem[],
  covers: CoverLookup = NO_COVERS,
  trainers: string[] = [],
  closed: ClosedGroup | null = null,
): CourseCard {
  const next = nextLaunch(launches)
  const softwareIds = relIds(doc.software)
  const topicIds = relIds(doc.topics)
  const formats = new Set<Format>(
    (doc.formats ?? []).filter((f): f is Format => f === 'online' || f === 'offline'),
  )
  for (const launch of launches) formats.add(launch.format)
  const price = next?.price ?? doc.price ?? null
  const slug = doc.slug ?? String(doc.id)
  const cover = pickCover({
    cover: doc.cover,
    title: doc.title,
    software: (doc.software ?? []).map((item) => relCover(item, covers.software)),
    topics: (doc.topics ?? []).map((item) => relCover(item, covers.topics)),
  })
  return {
    id: doc.id,
    slug,
    title: doc.title,
    shortTitle: shortCourseTitle(doc.title, doc.shortTitle),
    program: programLabel(doc.software?.[0], covers.programs),
    // «Результат одной строкой» понятнее обрывка описания; нет его — описание.
    summary: doc.outcome?.trim() || (doc.summary ?? null),
    duration: doc.duration ?? null,
    price,
    formats: [...formats],
    topics: topicIds,
    software: softwareIds,
    next,
    closed: next ? null : closed,
    difference: doc.difference?.trim() || null,
    offline: nextLaunch(launches.filter((launch) => launch.format === 'offline')),
    professions: courseProfessions({
      title: doc.title,
      topics: relSlugs(doc.topics, covers.topicSlugs),
      software: relSlugs(doc.software, covers.softwareSlugs),
    }),
    installment: Boolean(next?.installment),
    trainers,
    recorded: isRecordedCourse(doc.title),
    exam: isExam(doc.title),
    action: courseAction(launches.map((launch) => launch.state)),
    featured: Boolean(doc.featured),
    level: doc.level === 'start' || doc.level === 'working' ? doc.level : null,
    payNow: Boolean(doc.payNow),
    cover,
    image: courseArtSrc(slug) ?? coverSrc(cover),
  }
}

/** Запуски по курсам. */
function byCourse(launches: LaunchItem[]) {
  const map = new Map<number, LaunchItem[]>()
  for (const launch of launches)
    if (launch.courseId != null)
      map.set(launch.courseId, [...(map.get(launch.courseId) ?? []), launch])
  return map
}

/** Почему на курс нельзя записаться — по курсам: группы заполнены или отменены. */
function closedByCourse(docs: Launch[], today: string) {
  const grouped = new Map<number, Launch[]>()
  for (const doc of docs) {
    const id = typeof doc.course === 'object' ? doc.course?.id : doc.course
    if (id != null) grouped.set(id, [...(grouped.get(id) ?? []), doc])
  }
  return new Map(
    [...grouped].flatMap(([id, own]) => {
      const found = closedGroup(own, today)
      return found ? [[id, found] as const] : []
    }),
  )
}

/** То же для нескольких курсов — страница курса и корзина. */
export async function getClosedGroups(courses: number[]) {
  if (!courses.length) return new Map<number, ClosedGroup>()
  const payload = await cms()
  const today = astanaToday()
  const { docs } = await payload.find({
    collection: 'launches',
    where: {
      and: [
        { course: { in: courses } },
        { start: { greater_than_equal: dayToDate(today) } },
        { missing: { not_equals: true } },
      ],
    },
    pagination: false,
    depth: 0,
  })
  return closedByCourse(docs, today)
}

/**
 * Каталог: опубликованные курсы с ближайшими запусками; темы и программы для фильтра. За один
 * просмотр страницы читается один раз: его берут и шапка (поиск), и сама страница.
 */
export const getCatalog = cache(async () => {
  const payload = await cms()
  const today = astanaToday()
  const [courses, launchDocs, topics, software, trainers, pricing] = await Promise.all([
    payload.find({
      collection: 'courses',
      where: { status: { equals: 'published' } },
      sort: 'title',
      pagination: false,
      depth: 0,
      select: COURSE_FIELDS,
    }),
    payload.find({
      collection: 'launches',
      where: {
        and: [
          { end: { greater_than_equal: dayToDate(today) } },
          { missing: { not_equals: true } },
          { course: { exists: true } },
        ],
      },
      sort: 'start',
      pagination: false,
      depth: 1,
      populate: { courses: COURSE_LINK_FIELDS, trainers: TRAINER_LINK_FIELDS },
    }),
    payload.find({
      collection: 'course-topics',
      where: { status: { equals: 'published' } },
      sort: 'order',
      pagination: false,
      depth: 0,
    }),
    payload.find({
      collection: 'software',
      where: { status: { equals: 'published' } },
      sort: 'order',
      pagination: false,
      depth: 0,
    }),
    payload.find({
      collection: 'trainers',
      where: { status: { equals: 'published' } },
      sort: 'title',
      pagination: false,
      depth: 0,
      select: { title: true, courses: true },
    }),
    loadPricing(payload),
  ])
  const launches = launchDocs.docs.flatMap((doc) => {
    const item = toLaunch(doc, today, pricing)
    return item ? [item] : []
  })
  const grouped = byCourse(launches)
  const closed = closedByCourse(launchDocs.docs, today)
  const covers = {
    software: coverMap(software.docs),
    topics: coverMap(topics.docs),
    programs: new Map(software.docs.map((doc) => [doc.id, doc.title])),
    softwareSlugs: slugMap(software.docs),
    topicSlugs: slugMap(topics.docs),
  }
  const teachers = (id: number) =>
    trainers.docs.flatMap((doc) => (relIds(doc.courses).includes(id) ? [doc.title] : []))
  // Экзамен — не курс: его страница открывается из «Сертификации» (аудит 25.12.2026, № 20).
  const cards = courses.docs
    .filter((doc) => !isExam(doc.title))
    .map((doc) =>
      toCard(doc, grouped.get(doc.id) ?? [], covers, teachers(doc.id), closed.get(doc.id) ?? null),
    )
  // Сначала курсы с ближайшим стартом, затем остальные по названию.
  cards.sort((a, b) => {
    if (a.next && b.next) return a.next.start.localeCompare(b.next.start)
    if (a.next) return -1
    if (b.next) return 1
    return a.title.localeCompare(b.title, 'ru')
  })
  const filter = (list: (CourseTopic | Software)[]) =>
    list.map((item) => ({ id: item.id, slug: item.slug ?? String(item.id), title: item.title }))
  return { courses: cards, topics: filter(topics.docs), software: filter(software.docs) }
})

export type CatalogFilter = {
  topic?: string
  software?: string
  level?: string
  format?: string
  /** Профессия: /courses?who=konstruktor. */
  who?: string
  /** Поиск по названию курса и программы. */
  q?: string
}

type Catalog = Awaited<ReturnType<typeof getCatalog>>

/**
 * Слова, по которым находится курс (аудит 25.12.2026, № 10), — одни и те же в каталоге и в поиске по
 * сайту: полное название, программы, темы, профессии, а также «очно», «онлайн», «сертификат» и
 * «рассрочка» — только там, где это правда. Слова профессий — только когда в запросе профессия: иначе
 * «интерьер» находил бы все курсы архитектора из-за «дизайнера интерьера».
 */
export function courseSearchNames(catalog: Catalog, course: CourseCard, query: string) {
  const titles = (list: { id: number; title: string }[], ids: number[]) =>
    list.flatMap((item) => (ids.includes(item.id) ? [item.title] : []))
  return [
    course.title,
    ...titles(catalog.software, course.software),
    ...titles(catalog.topics, course.topics),
    ...(professionInQuery(query) ? professionWords(course.professions) : []),
    ...(course.offline ? ['очно'] : []),
    ...(course.next?.format === 'online' ? ['онлайн'] : []),
    ...(course.recorded ? ['в записи'] : ['сертификат']),
    ...(course.installment ? ['рассрочка Kaspi'] : []),
  ]
}

/** Слова, равные названию: уровень («с нуля») — такие курсы выше найденных по программе. */
export const courseOwnNames = (course: CourseCard) => levelWords(course.level)

/**
 * Запрос, по которому ищем курсы (аудит 28.12.2026, № 27, 29): без слов об условиях («цена revit») и
 * с исправленной опечаткой. text — null, если спрашивают только об условиях.
 */
export function fixCourseQuery(catalog: Catalog, query: string) {
  const text = courseQuery(query)
  if (!text) return { text: null, fixed: null }
  const fixed = correctQuery(text, [
    ...catalog.courses.flatMap((course) => [
      ...courseSearchNames(catalog, course, ''),
      ...courseOwnNames(course),
    ]),
    ...professionWords(PROFESSIONS.map((item) => item.slug)),
  ])
  return { text: fixed ?? text, fixed }
}

/** Ищут очное обучение: «очно», «очные курсы Revit». */
export const asksOffline = (query: string) => /(?<![а-яё])очн/iu.test(query)

/** Карточка курса с очной группой вместо ближайшей онлайн: иначе в отборе «Очно» стоит «онлайн». */
export const offlineCard = (course: CourseCard): CourseCard =>
  course.offline ? { ...course, next: course.offline } : course

/** Фильтр каталога: тема, программа, профессия, формат (corporate — курсы без дат) и поиск. */
export function filterCourses(catalog: Catalog, filter: CatalogFilter) {
  const topic = catalog.topics.find((t) => t.slug === filter.topic)
  const program = catalog.software.find((s) => s.slug === filter.software)
  const query = filter.q ?? ''
  const who = professionBySlug(filter.who)?.slug
  const found = catalog.courses.filter((course) => {
    if (topic && !course.topics.includes(topic.id)) return false
    if (program && !course.software.includes(program.id)) return false
    if (who && !course.professions.includes(who)) return false

    if (
      query &&
      !matchesSearch(query, [
        ...courseSearchNames(catalog, course, query),
        ...courseOwnNames(course),
      ])
    )
      return false
    if (filter.level && course.level !== filter.level) return false
    if (filter.format === 'corporate') return course.action === 'corporate'
    if (filter.format === 'offline') return Boolean(course.offline)
    if (filter.format === 'online') return course.formats.includes('online')
    return true
  })
  return filter.format === 'offline' || asksOffline(query) ? found.map(offlineCard) : found
}

/** Адрес страницы о ваучере на экзамен: она лежит в «Курсах», но в каталоге её нет (isExam). */
export async function getExamPage() {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'courses',
    where: { and: [{ title: { like: 'Сертификация' } }, { status: { equals: 'published' } }] },
    pagination: false,
    depth: 0,
    select: { title: true, slug: true },
  })
  const doc = docs.find((item) => isExam(item.title))
  return doc?.slug ? `/courses/${doc.slug}` : null
}

/** Курс для страницы: условия, запуски, тренеры, кнопка, платёж по рассрочке. */
export async function getCourse(slug: string) {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'courses',
    where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
    limit: 1,
    depth: 1,
  })
  const doc = docs[0]
  if (!doc) return null
  const launches = await getLaunches({ course: { equals: doc.id } })
  const closed = nextLaunch(launches) ? null : (await getClosedGroups([doc.id])).get(doc.id)
  const card = toCard(doc, launches, NO_COVERS, [], closed ?? null)
  const { docs: own } = await payload.find({
    collection: 'trainers',
    where: { and: [{ courses: { in: [doc.id] } }, { status: { equals: 'published' } }] },
    pagination: false,
    depth: 1,
    populate: { courses: COURSE_LINK_FIELDS },
  })
  const trainers = new Map<string, Trainer>()
  for (const trainer of own) if (trainer.slug) trainers.set(trainer.slug, trainer)
  const fromLaunches = launches.flatMap((launch) => (launch.trainer ? [launch.trainer.slug] : []))
  const missing = fromLaunches.filter((s) => !trainers.has(s))
  if (missing.length) {
    const { docs: more } = await payload.find({
      collection: 'trainers',
      where: { and: [{ slug: { in: missing } }, { status: { equals: 'published' } }] },
      pagination: false,
      depth: 1,
      populate: { courses: COURSE_LINK_FIELDS },
    })
    for (const trainer of more) if (trainer.slug) trainers.set(trainer.slug, trainer)
  }
  // Первым — тот, кто ведёт ближайшую группу: его и показываем в первом экране и крупным блоком.
  const turn = (trainer: Trainer) => {
    const at = fromLaunches.indexOf(trainer.slug ?? '')
    return at < 0 ? fromLaunches.length : at
  }
  const settings = await loadPaymentSettings(payload)
  return {
    doc,
    card,
    launches,
    trainers: [...trainers.values()].sort((a, b) => turn(a) - turn(b)),
    topics: (doc.topics ?? []).flatMap((t) => (typeof t === 'object' ? [t] : [])),
    software: (doc.software ?? []).flatMap((s) => (typeof s === 'object' ? [s] : [])),
    offer: courseOffer(doc, card.next, settings),
    groups: courseGroups(doc, launches, settings),
    /** Рассрочка у курса возможна: цены ещё нет, но в настройках и у курса она не выключена. */
    installmentPossible: settings.installment.enabled && !doc.installment?.off,
  }
}

/**
 * Названия курса и его программ — по ним ищутся слова «без наценки» рассрочки. programs — названия
 * программ по ID, когда у курса только их номера (списки запусков).
 */
export function courseNames(doc: Course, programs: Map<number, string> = new Map()) {
  const software = (doc.software ?? []).flatMap(
    (s) => (typeof s === 'object' ? s.title : programs.get(s)) ?? [],
  )
  return [doc.title, ...software]
}

export type CourseOffer = {
  /** Запуск, который ляжет в корзину. */
  launchId: number
  /** Цена за слушателя — с наценкой рассрочки, одна для всех способов оплаты (08.12). */
  price: number
  /** Цена без наценки — «от … с учётом бонусов»; равна price, если бонусов нет. */
  base: number
  /** Бонусы за место при оплате без рассрочки (price − base). */
  bonus: number
  /** Рассрочка Kaspi за одного слушателя (без брони), если есть. */
  monthly: number | null
  months: number | null
  /** Бронь за место, если есть. */
  booking: number | null
  cancelDays: number
  /** До старта не меньше cancelDays дней: бронь ещё можно вернуть. */
  refundable: boolean
  /** Обычная цена (с наценкой), пока действует ранняя; иначе null. */
  regularPrice: number | null
  /** Ранняя цена действует по этот день (ГГГГ-ММ-ДД). */
  earlyUntil: string | null
  /** Свободных мест у запуска (вписал менеджер); null — не вписано. */
  seatsLeft: number | null
}

/** Правило рассрочки курса по его цене из расписания — как в корзине. */
function courseRule(
  doc: Course,
  base: number,
  settings: PaymentSettings,
  programs?: Map<number, string>,
) {
  return installmentRule(
    base,
    courseNames(doc, programs),
    settings.installment,
    doc.installment?.months ?? null,
    Boolean(doc.installment?.off),
  )
}

/**
 * Цена курса в резерве (аудит 14.12): та же, что покажет корзина, — чтобы человек видел её ещё на
 * странице курса. Платить её — когда откроется запись. Не резерв или нет цены — null.
 */
export function reservePrice(doc: Course, launch: LaunchItem | null, settings: PaymentSettings) {
  const base = launch?.state === 'reserve' ? launch.price : null
  return base ? coursePrice(base, courseRule(doc, base, settings)).price : null
}

/**
 * Цена группы на странице курса (запись открыта) — цена с наценкой рассрочки,
 * платёж в месяц, «от» с учётом бонусов и бронь по настройкам. Нет записи или цены — null (у резерва и заявки цены нет).
 */
export function courseOffer(
  doc: Course,
  launch: LaunchItem | null,
  settings: PaymentSettings,
): CourseOffer | null {
  const base = launch?.state === 'sale' ? launch.price : null
  if (!launch || !base) return null
  const rule = courseRule(doc, base, settings)
  const { price, bonus } = coursePrice(base, rule)
  const plan = rule ? installmentPlan(price, 1, rule) : null
  return {
    launchId: launch.id,
    price,
    base,
    bonus,
    monthly: plan?.monthly ?? null,
    months: plan?.months ?? null,
    booking: bookingFee(price, settings.booking),
    cancelDays: settings.booking.cancelDays,
    refundable: bookingRefundable(launch.start, astanaToday(), settings.booking.cancelDays),
    regularPrice: launch.regularPrice
      ? coursePrice(launch.regularPrice, courseRule(doc, launch.regularPrice, settings)).price
      : null,
    earlyUntil: launch.earlyUntil,
    seatsLeft: launch.seatsLeft,
  }
}

/** Группа курса для выбора даты на его странице: всё, что показывает карточка записи. */
export type CourseGroup = {
  id: number
  period: string
  time: string | null
  weekdays: string | null
  days: number | null
  format: Format
  formatLabel: string
  state: 'sale' | 'reserve' | 'full'
  seatsLeft: number | null
  /** Цена, рассрочка, бонусы и бронь — запись открыта и цена есть. */
  offer: CourseOffer | null
  /** Цена курса в резерве: платить, когда откроется запись. */
  reservePrice: number | null
  /** У курса этой группы есть рассрочка Kaspi — и в резерве, до цены в корзине. */
  installment: boolean
}

/** Группы, из которых выбирают на странице курса (уже идущие — нет). */
export function courseGroups(
  doc: Course,
  launches: LaunchItem[],
  settings: PaymentSettings,
): CourseGroup[] {
  return launches.flatMap((launch) =>
    launch.state === 'running'
      ? []
      : [
          {
            id: launch.id,
            period: launch.period,
            time: launch.time ? timeText(launch.time) : null,
            weekdays: launch.weekdays,
            days: launch.days,
            format: launch.format,
            formatLabel: FORMAT_LABELS[launch.format],
            state: launch.state,
            seatsLeft: launch.seatsLeft,
            offer: courseOffer(doc, launch, settings),
            reservePrice: reservePrice(doc, launch, settings),
            installment: launch.installment,
          },
        ],
  )
}

/** «Похожие курсы» внизу страницы курса: та же программа или тема, до трёх карточек. */
export async function getSimilarCourses(card: CourseCard) {
  if (card.exam) return []
  const catalog = await getCatalog()
  return similarCourses(card, catalog.courses)
}

/** «Ближайшая группа по этой программе» у курса без даты: чей это курс и сама группа. */
export type ProgramGroup = {
  slug: string
  title: string
  period: string
  weekdays: string | null
  time: string | null
  formatLabel: string
  state: 'sale' | 'reserve'
  /** Цена места в этой группе (с наценкой рассрочки) — «от …» у курса без своей цены. */
  price: number | null
  /** Старт в ближайшие месяцы: про далёкую дату «Не хотите ждать?» не спрашиваем. */
  soon: boolean
  /** «Чем отличается» тот курс. */
  difference: string | null
}

/** Курсу без даты — ближайшая группа по той же программе (src/domain/programGroup.mjs); нет — null. */
export async function getProgramGroup(card: CourseCard): Promise<ProgramGroup | null> {
  if (card.next || card.recorded || card.exam) return null
  const found = programGroup(card, (await getCatalog()).courses)
  const next = found?.next
  if (!found || !next || (next.state !== 'sale' && next.state !== 'reserve')) return null
  return {
    slug: found.slug,
    title: found.shortTitle,
    period: next.period,
    weekdays: next.weekdays,
    time: next.time,
    formatLabel: FORMAT_LABELS[next.format],
    state: next.state,
    price: next.listPrice,
    soon: next.start <= addMonths(astanaToday(), RESERVE_MONTHS),
    difference: found.difference,
  }
}

/** «1 декабря» — для подписей. */
export function dayLabel(day: string) {
  return dayText(day, astanaToday())
}

export type RequestKind = 'signup' | 'reserve' | 'corporate' | 'question'
const ACTION_KIND = { sale: 'signup', reserve: 'reserve', corporate: 'corporate' } as const
const KIND_STATE = { signup: 'sale', reserve: 'reserve' } as const

/**
 * Что показать на странице заявки: курс, запуски для выбора и вид заявки. Вид из адреса
 * сверяется с курсом: если записи или резерва у курса уже нет (статус сменился, пока страница
 * была открыта), форма становится такой, как кнопка курса сейчас.
 */
export async function getRequestContext(kind: string, slug: string | null, launch: number | null) {
  const asked: RequestKind =
    kind === 'signup' || kind === 'reserve' || kind === 'corporate' ? kind : 'question'
  const data = slug ? await getCourse(slug) : null
  // Вопрос и обучение сотрудников можно отправить и без курса.
  if (!data)
    return asked === 'question' || (asked === 'corporate' && !slug)
      ? { kind: asked, course: null, launches: [], launch: null }
      : null
  let final: RequestKind = asked
  if (asked === 'signup' || asked === 'reserve') {
    const has = data.launches.some((item) => item.state === KIND_STATE[asked])
    if (!has) final = ACTION_KIND[data.card.action]
  }
  const launches =
    final === 'signup' || final === 'reserve'
      ? data.launches.filter((item) => item.state === KIND_STATE[final as 'signup' | 'reserve'])
      : []
  const chosen = launches.find((item) => item.id === launch) ?? launches[0] ?? null
  return { kind: final, course: data.card, launches, launch: chosen }
}
