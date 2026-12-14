import type { Payload } from 'payload'
import { courseSlug, lpKey } from '../domain/courseSync.mjs'
import { OLD_SITE } from '../domain/legacyPages.mjs'
import { isModuleSummary, parseCoursePage } from '../domain/lpCoursePage.mjs'
import {
  catalogCourses,
  catalogMenu,
  INFO_PAGES,
  infoPage,
  newsList,
  newsPage,
  pageCount,
  REVIEWS_PATH,
  reviewList,
  teacherList,
  teacherPage,
} from '../domain/lpLegacy.mjs'
import { saveState } from './integrations'
import { mediaStorageReady, saveRemoteImage } from './remoteMedia'
import { readScheduleNow } from './schedule'

/**
 * Перенос со старого l-p.kz силами сервера сайта (кнопка «Перенести со старого сайта» в
 * админке): страницы читает сервер, разбор — src/domain/lpLegacy.mjs и lpCoursePage.mjs.
 * Повторяемо: запись узнаётся по «Уникальному ключу переноса» (legacyKey), второй раз не
 * заводится, а обновляется. Шаги короткие (порция — несколько секунд), браузер вызывает их по
 * очереди: на Vercel запрос живёт не дольше минуты.
 *
 * Что повторный перенос не трогает: «Активность» и адрес уже заведённых записей, своё фото и
 * обложку из «Медиа», «Коротко для карточки», если оно заполнено, темы и программы курса, если
 * они уже выбраны. Тексты (описание курса, резюме, новость, страница) — заменяет.
 */
const FETCH_MS = 15_000
const options = { overrideAccess: true, depth: 0 } as const

export type Step =
  | 'catalog'
  | 'courses'
  | 'trainers'
  | 'news'
  | 'pages'
  | 'reviews'
  | 'pictures'
  | 'schedule'
export const STEPS: Step[] = [
  'catalog',
  'courses',
  'trainers',
  'news',
  'pages',
  'reviews',
  'pictures',
  'schedule',
]

export type StepResult = {
  message: string
  /** Следующий вызов; null — перенос закончен. */
  next: { step: Step; offset: number } | null
  errors: string[]
}

const COURSE_BATCH = 6
const TRAINER_BATCH = 6
const NEWS_BATCH = 8
const REVIEW_BATCH = 120

/** Страница старого сайта как текст: кодировка из ответа (у Битрикса бывает windows-1251). */
async function download(path: string) {
  const response = await fetch(new URL(path, OLD_SITE), {
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_MS),
    headers: { 'user-agent': 'l-p.kz new site (import)' },
  })
  if (!response.ok) throw new Error(`l-p.kz ответил ${response.status} на ${path}`)
  const bytes = await response.arrayBuffer()
  const type = response.headers.get('content-type') ?? ''
  const head = new TextDecoder('latin1').decode(bytes.slice(0, 2048))
  const charset =
    /charset=["']?([\w-]+)/i.exec(type)?.[1] ?? /charset=["']?([\w-]+)/i.exec(head)?.[1]
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(bytes)
  } catch {
    return new TextDecoder('utf-8').decode(bytes)
  }
}

/** Все страницы списка Битрикса: первая и «?PAGEN_1=2…» (адрес с «?» или без). */
async function downloadAll(path: string) {
  const first = await download(path)
  const more = Array.from({ length: pageCount(first) - 1 }, (_, i) =>
    download(`${path}${path.includes('?') ? '&' : '?'}PAGEN_1=${i + 2}`),
  )
  return [first, ...(await Promise.all(more))]
}

function reason(error: unknown) {
  if (error instanceof Error && error.name === 'TimeoutError') return 'l-p.kz не ответил вовремя'
  if (error instanceof TypeError) return 'страница l-p.kz не открылась'
  return error instanceof Error ? error.message : 'ошибка'
}

type Keyed =
  | 'courses'
  | 'trainers'
  | 'publications'
  | 'pages'
  | 'course-topics'
  | 'software'
  | 'reviews'

/** Записи коллекции с ключами переноса: ключ → id. */
async function byKey(payload: Payload, collection: Keyed, prefix: string) {
  const { docs } = await payload.find({
    collection,
    where: { legacyKey: { contains: prefix } },
    pagination: false,
    select: { legacyKey: true },
    ...options,
  })
  const map = new Map<string, number>()
  for (const doc of docs) if (doc.legacyKey) map.set(doc.legacyKey, doc.id)
  return map
}

/** Темы и программы из меню, курсы из их списков: что за курсы, к каким темам и программам. */
async function stepCatalog(payload: Payload): Promise<StepResult> {
  const errors: string[] = []
  const menu = catalogMenu(await download('/courses/'))
  if (!menu.topics.length) throw new Error('на странице курсов l-p.kz нет меню тем')
  const ids = { topics: new Map<string, number>(), software: new Map<string, number>() }
  for (const [kind, collection, prefix] of [
    ['topics', 'course-topics', 'lp-th-'],
    ['software', 'software', 'lp-pr-'],
  ] as const) {
    const existing = await byKey(payload, collection, prefix)
    for (const [index, item] of menu[kind].entries()) {
      const key = `${prefix}${item.id}`
      const found = existing.get(key)
      const url = `${OLD_SITE}/courses/index.php?${kind === 'topics' ? 'th' : 'pr'}=${item.id}`
      const doc = found
        ? await payload.update({
            collection,
            id: found,
            // Название не перезаписываем: его правят в админке (AutoCAD вместо «Autocad»,
            // 14.12.2026), повторный перенос не должен возвращать старое написание.
            data: { legacyUrl: url },
            ...options,
          })
        : await payload.create({
            collection,
            data: {
              title: item.title,
              status: 'published',
              order: (index + 1) * 10,
              legacyKey: key,
              legacyUrl: url,
            },
            ...options,
          })
      ids[kind].set(item.id, doc.id)
    }
  }
  // Курсы по спискам тем и программ: один курс бывает в нескольких темах и программах.
  type Found = {
    title: string
    summary: string
    duration: string
    topics: number[]
    software: number[]
  }
  const courses = new Map<string, Found>()
  // Весь каталог (/courses/, тоже по страницам) — и курсы вне тем и программ.
  const lists = [
    { kind: 'all' as const, id: '', path: '/courses/' },
    ...menu.topics.map((t) => ({
      kind: 'topics' as const,
      id: t.id,
      path: `/courses/index.php?th=${t.id}`,
    })),
    ...menu.software.map((s) => ({
      kind: 'software' as const,
      id: s.id,
      path: `/courses/index.php?pr=${s.id}`,
    })),
  ]
  const pages = await Promise.all(
    lists.map(async (list) => {
      try {
        return { list, items: (await downloadAll(list.path)).flatMap(catalogCourses) }
      } catch (error) {
        errors.push(`${list.path}: ${reason(error)}`)
        return { list, items: [] }
      }
    }),
  )
  for (const { list, items } of pages)
    for (const item of items) {
      const found = courses.get(item.id) ?? {
        title: item.title,
        summary: item.summary,
        duration: item.duration,
        topics: [],
        software: [],
      }
      if (list.kind !== 'all') {
        const siteId = ids[list.kind].get(list.id)
        if (siteId != null && !found[list.kind].includes(siteId)) found[list.kind].push(siteId)
      }
      courses.set(item.id, found)
    }
  const existing = await byKey(payload, 'courses', 'lp-course-')
  let created = 0
  let updated = 0
  for (const [id, course] of courses) {
    const key = lpKey(id)
    const legacyUrl = `${OLD_SITE}/courses/detail.php?ID=${id}`
    try {
      const found = existing.get(key)
      if (found) {
        const doc = await payload.findByID({ collection: 'courses', id: found, ...options })
        await payload.update({
          collection: 'courses',
          id: found,
          data: {
            legacyUrl,
            ...(doc.topics?.length ? {} : { topics: course.topics }),
            ...(doc.software?.length ? {} : { software: course.software }),
            ...(doc.summary?.trim() ? {} : { summary: course.summary || null }),
            ...(doc.duration?.trim() ? {} : { duration: course.duration || null }),
          },
          ...options,
        })
        updated++
      } else {
        await payload.create({
          collection: 'courses',
          data: {
            title: course.title,
            slug: courseSlug(course.title),
            status: 'published',
            summary: course.summary || null,
            duration: course.duration || null,
            topics: course.topics,
            software: course.software,
            legacyKey: key,
            legacyUrl,
          },
          ...options,
        })
        created++
      }
    } catch (error) {
      errors.push(`${course.title}: ${reason(error)}`)
    }
  }
  return {
    message: `Темы: ${menu.topics.length}, программы: ${menu.software.length}. Курсов в каталоге l-p.kz: ${courses.size} (новых ${created}, обновлено ${updated}).`,
    next: { step: 'courses', offset: 0 },
    errors,
  }
}

/** Описания и программы курсов со страниц detail.php?ID=… (порция курсов). */
async function stepCourses(payload: Payload, offset: number): Promise<StepResult> {
  const errors: string[] = []
  const { docs, totalDocs } = await payload.find({
    collection: 'courses',
    where: { legacyKey: { contains: 'lp-course-' } },
    sort: 'id',
    limit: COURSE_BATCH,
    page: Math.floor(offset / COURSE_BATCH) + 1,
    ...options,
  })
  const pages = await Promise.all(
    docs.map(async (doc) => {
      const id = /^lp-course-(\d+)$/.exec(doc.legacyKey ?? '')?.[1]
      try {
        const page = parseCoursePage(await download(`/courses/detail.php?ID=${id}`))
        if (!page) throw new Error('на странице нет описания курса')
        return { doc, page }
      } catch (error) {
        errors.push(`${doc.title}: ${reason(error)}`)
        return null
      }
    }),
  )
  for (const item of pages) {
    if (!item) continue
    const { doc, page } = item
    const keepSummary = doc.summary?.trim() && !isModuleSummary(doc.summary)
    try {
      await payload.update({
        collection: 'courses',
        id: doc.id,
        data: {
          description: page.description,
          ...(keepSummary ? {} : { summary: page.summary || doc.summary || null }),
          ...(page.hours && !doc.duration?.trim() ? { duration: page.hours } : {}),
        },
        ...options,
      })
    } catch (error) {
      errors.push(`${doc.title}: не сохранилось — ${reason(error)}`)
    }
  }
  const done = offset + docs.length
  return {
    message: `Описания курсов: ${done} из ${totalDocs}.`,
    next: done < totalDocs ? { step: 'courses', offset: done } : { step: 'trainers', offset: 0 },
    errors,
  }
}

/** Тренеры: список и страницы резюме (порция). Курсы тренера — по номерам курсов l-p.kz. */
async function stepTrainers(payload: Payload, offset: number): Promise<StepResult> {
  const errors: string[] = []
  const seen = new Set<string>()
  const list = (await downloadAll('/training/teachers/'))
    .flatMap(teacherList)
    .filter((item) => !seen.has(item.id) && seen.add(item.id))
  if (!list.length) throw new Error('на странице экспертов l-p.kz нет списка тренеров')
  const batch = list.slice(offset, offset + TRAINER_BATCH)
  const [existing, courses] = await Promise.all([
    byKey(payload, 'trainers', 'lp-teacher-'),
    byKey(payload, 'courses', 'lp-course-'),
  ])
  const pages = await Promise.all(
    batch.map(async (item) => {
      try {
        return {
          item,
          page: teacherPage(await download(`/training/teachers/detail.php?ID=${item.id}`)),
        }
      } catch (error) {
        errors.push(`${item.name}: ${reason(error)}`)
        return null
      }
    }),
  )
  for (const entry of pages) {
    if (!entry) continue
    const { item, page } = entry
    const key = `lp-teacher-${item.id}`
    const own = (page?.courses ?? []).flatMap((id) => {
      const site = courses.get(lpKey(id))
      return site == null ? [] : [site]
    })
    const data = {
      title: page?.name || item.name,
      position: page?.position || null,
      qualification: page?.qualification || null,
      resume: page?.resume || null,
      photoUrl: page?.photo || item.photo || null,
      legacyUrl: `${OLD_SITE}/training/teachers/detail.php?ID=${item.id}`,
    }
    try {
      const found = existing.get(key)
      if (found) {
        const doc = await payload.findByID({ collection: 'trainers', id: found, ...options })
        const before = (doc.courses ?? []).map((c) => (typeof c === 'number' ? c : c.id))
        await payload.update({
          collection: 'trainers',
          id: found,
          data: { ...data, courses: [...new Set([...before, ...own])] },
          ...options,
        })
      } else
        await payload.create({
          collection: 'trainers',
          data: { ...data, status: 'published', courses: own, legacyKey: key },
          ...options,
        })
    } catch (error) {
      errors.push(`${item.name}: не сохранилось — ${reason(error)}`)
    }
  }
  const done = offset + batch.length
  return {
    message: `Тренеры: ${done} из ${list.length}.`,
    next: done < list.length ? { step: 'trainers', offset: done } : { step: 'news', offset: 0 },
    errors,
  }
}

/** Все новости из списка /about/news/ (все страницы списка). */
async function allNews() {
  const seen = new Set<string>()
  return (await downloadAll('/about/news/'))
    .flatMap((html) => newsList(html).news)
    .filter((item) => !seen.has(item.id) && seen.add(item.id))
}

/** Адрес новости из названия логотипа (ошибка первого переноса). */
const BAD_NEWS_SLUG = /^uchebnyy-tsentr-layn-praktik(-\d+)?$/

/** Новости: текст со страницы новости, дата и обложка из списка (порция). */
async function stepNews(payload: Payload, offset: number): Promise<StepResult> {
  const errors: string[] = []
  const list = await allNews()
  const batch = list.slice(offset, offset + NEWS_BATCH)
  const existing = await byKey(payload, 'publications', 'lp-news-')
  const pages = await Promise.all(
    batch.map(async (item) => {
      try {
        const page = newsPage(await download(`/about/news/${item.id}/`))
        if (!page) throw new Error('на странице нет текста новости')
        return { item, page }
      } catch (error) {
        errors.push(`${item.title}: ${reason(error)}`)
        return null
      }
    }),
  )
  for (const entry of pages) {
    if (!entry) continue
    const { item, page } = entry
    const key = `lp-news-${item.id}`
    const data = {
      title: item.title || page.title,
      body: page.body,
      publishedAt: page.publishedAt ?? item.publishedAt ?? undefined,
      coverUrl: item.cover || null,
      legacyUrl: `${OLD_SITE}/about/news/${item.id}/`,
    }
    try {
      const found = existing.get(key)
      if (found) {
        const doc = await payload.findByID({ collection: 'publications', id: found, ...options })
        await payload.update({
          collection: 'publications',
          id: found,
          data: {
            ...data,
            ...(doc.excerpt?.trim() ? {} : { excerpt: page.excerpt || null }),
            // Первый перенос 03.12.2026 взял название из логотипа — адрес такой новости делаем
            // заново из настоящего названия. Свой адрес, поправленный в админке, не трогаем.
            ...(BAD_NEWS_SLUG.test(doc.slug ?? '') ? { slug: '' } : {}),
          },
          ...options,
        })
      } else
        await payload.create({
          collection: 'publications',
          data: {
            ...data,
            kind: 'news',
            status: 'published',
            excerpt: page.excerpt || null,
            legacyKey: key,
          },
          ...options,
        })
    } catch (error) {
      errors.push(`${item.title}: не сохранилось — ${reason(error)}`)
    }
  }
  const done = offset + batch.length
  return {
    message: `Новости: ${done} из ${list.length}.`,
    next: done < list.length ? { step: 'news', offset: done } : { step: 'pages', offset: 0 },
    errors,
  }
}

/** «О центре», оферта, реквизиты: текст целиком в «Страницы сайта» с тем же кодом. */
async function stepPages(payload: Payload): Promise<StepResult> {
  const errors: string[] = []
  let done = 0
  for (const info of INFO_PAGES) {
    try {
      const page = infoPage(await download(info.path))
      if (!page) throw new Error('на странице нет текста')
      const { docs } = await payload.find({
        collection: 'pages',
        where: { slug: { equals: info.slug } },
        limit: 1,
        ...options,
      })
      const data = {
        body: page.body,
        lead: null,
        legacyKey: `lp-page-${info.slug}`,
        legacyUrl: `${OLD_SITE}${info.path}`,
      }
      const found = docs[0]
      if (found) await payload.update({ collection: 'pages', id: found.id, data, ...options })
      else
        await payload.create({
          collection: 'pages',
          data: { ...data, title: info.title, slug: info.slug, status: 'published' },
          ...options,
        })
      done++
    } catch (error) {
      errors.push(`${info.title}: ${reason(error)}`)
    }
  }
  return {
    message: `Страницы «О центре», оферта, реквизиты: перенесено ${done} из ${INFO_PAGES.length}.`,
    next: { step: 'reviews', offset: 0 },
    errors,
  }
}

const PICTURE_BATCH = 8
const OLD_IMAGE = /!\[([^\]]*)\]\((https:\/\/(?:www\.)?l-p\.kz\/[^)\s]+)\)/g

type PictureTask = {
  what: string
  url: string
  alt: string
  apply: (saved: { id: number; url: string }) => Promise<unknown>
}

/** Что ещё ссылается на картинки старого сайта: фото тренеров, обложки, картинки в текстах. */
async function pictureTasks(payload: Payload): Promise<PictureTask[]> {
  const tasks: PictureTask[] = []
  const trainers = await payload.find({
    collection: 'trainers',
    where: { and: [{ photoUrl: { exists: true } }, { photo: { exists: false } }] },
    sort: 'id',
    pagination: false,
    ...options,
  })
  for (const doc of trainers.docs)
    if (doc.photoUrl)
      tasks.push({
        what: `фото: ${doc.title}`,
        url: doc.photoUrl,
        alt: doc.title,
        apply: (saved) =>
          payload.update({
            collection: 'trainers',
            id: doc.id,
            data: { photo: saved.id },
            ...options,
          }),
      })
  const news = await payload.find({
    collection: 'publications',
    where: { and: [{ coverUrl: { exists: true } }, { cover: { exists: false } }] },
    sort: 'id',
    pagination: false,
    ...options,
  })
  for (const doc of news.docs)
    if (doc.coverUrl)
      tasks.push({
        what: `обложка: ${doc.title}`,
        url: doc.coverUrl,
        alt: doc.title,
        apply: (saved) =>
          payload.update({
            collection: 'publications',
            id: doc.id,
            data: { cover: saved.id },
            ...options,
          }),
      })
  const texts = [
    ['courses', 'description'],
    ['trainers', 'resume'],
    ['publications', 'body'],
    ['pages', 'body'],
  ] as const
  for (const [collection, field] of texts) {
    const { docs } = await payload.find({
      collection,
      where: { [field]: { contains: 'l-p.kz/' } },
      sort: 'id',
      pagination: false,
      ...options,
    })
    for (const doc of docs) {
      const text = String((doc as unknown as Record<string, unknown>)[field] ?? '')
      for (const match of text.matchAll(OLD_IMAGE)) {
        const [, alt = '', url = ''] = match
        tasks.push({
          what: `картинка в тексте: ${doc.title}`,
          url,
          alt: alt || doc.title,
          apply: async (saved) => {
            const fresh = await payload.findByID({ collection, id: doc.id, ...options })
            const current = String((fresh as unknown as Record<string, unknown>)[field] ?? '')
            await payload.update({
              collection,
              id: doc.id,
              data: { [field]: current.split(`](${url})`).join(`](${saved.url})`) },
              ...options,
            })
          },
        })
      }
    }
  }
  return tasks
}

/**
 * Картинки старого сайта → «Медиа» (когда хранилище подключено): фото тренеров, обложки
 * новостей, картинки в текстах. Скачанная картинка исчезает из списка задач; не скачавшиеся
 * остаются в начале списка, offset — сколько их пропустить.
 */
async function stepPictures(payload: Payload, offset: number): Promise<StepResult> {
  if (!mediaStorageReady())
    return {
      message: 'Картинки остались ссылками на старый сайт: хранилище картинок ещё не подключено.',
      next: { step: 'schedule', offset: 0 },
      errors: [],
    }
  const tasks = await pictureTasks(payload)
  const batch = tasks.slice(offset, offset + PICTURE_BATCH)
  const errors: string[] = []
  for (const task of batch) {
    try {
      const saved = await saveRemoteImage(payload, task.url, task.alt, `lp-img:${task.url}`)
      await task.apply(saved)
    } catch (error) {
      errors.push(`${task.what}: ${reason(error)}`)
    }
  }
  const skipped = offset + errors.length
  const left = tasks.length - batch.length + errors.length - skipped
  return {
    message: `Картинки в «Медиа»: осталось ${Math.max(0, left)}.`,
    next:
      batch.length && left > 0
        ? { step: 'pictures', offset: skipped }
        : { step: 'schedule', offset: 0 },
    errors,
  }
}

/**
 * Отзывы: весь список старого сайта одной страницей, порция за вызов. Курс — по номеру программы
 * старого сайта. Повторный перенос обновляет текст и автора, но не «Активность» и не курс,
 * выбранный вручную.
 */
async function stepReviews(payload: Payload, offset: number): Promise<StepResult> {
  const errors: string[] = []
  const list = reviewList(await download(REVIEWS_PATH))
  const batch = list.slice(offset, offset + REVIEW_BATCH)
  const [existing, courses] = await Promise.all([
    byKey(payload, 'reviews', 'lp-review-'),
    byKey(payload, 'courses', 'lp-course-'),
  ])
  let linked = 0
  for (const item of batch) {
    const course = item.courseId ? (courses.get(lpKey(item.courseId)) ?? null) : null
    if (course) linked += 1
    const data = {
      name: item.name || 'Слушатель',
      position: item.position || null,
      company: item.company || null,
      text: item.text,
      received: Number(item.id),
      legacyUrl: `${OLD_SITE}/training/reviews/${item.id}/`,
    }
    try {
      const found = existing.get(`lp-review-${item.id}`)
      if (found) {
        const doc = await payload.findByID({ collection: 'reviews', id: found, ...options })
        await payload.update({
          collection: 'reviews',
          id: found,
          data: { ...data, ...(doc.course ? {} : { course }) },
          ...options,
        })
      } else
        await payload.create({
          collection: 'reviews',
          data: { ...data, course, status: 'published', legacyKey: `lp-review-${item.id}` },
          ...options,
        })
    } catch (error) {
      errors.push(`Отзыв ${item.id} (${item.name}): не сохранился — ${reason(error)}`)
    }
  }
  const done = offset + batch.length
  return {
    message: `Отзывы: ${done} из ${list.length} (в этой порции с курсом — ${linked}).`,
    next: done < list.length ? { step: 'reviews', offset: done } : { step: 'pictures', offset: 0 },
    errors,
  }
}

/** В конце — прочитать расписание: запуски свяжутся с перенесёнными курсами и тренерами. */
async function stepSchedule(payload: Payload): Promise<StepResult> {
  const state = await readScheduleNow(payload, 'button')
  return {
    message: state.error
      ? `Расписание не прочиталось: ${state.error}. Нажмите «Прочитать сейчас» на странице «Расписание курсов».`
      : `Расписание прочитано: запусков ${state.rows}, связаны с курсами и тренерами.`,
    next: null,
    errors: state.report?.errors ?? [],
  }
}

/** Один шаг переноса; ошибка шага целиком — текстом, перенос можно продолжить с этого шага. */
export async function runImportStep(
  payload: Payload,
  step: Step,
  offset: number,
): Promise<StepResult> {
  const result =
    step === 'catalog'
      ? await stepCatalog(payload)
      : step === 'courses'
        ? await stepCourses(payload, offset)
        : step === 'trainers'
          ? await stepTrainers(payload, offset)
          : step === 'news'
            ? await stepNews(payload, offset)
            : step === 'pages'
              ? await stepPages(payload)
              : step === 'reviews'
                ? await stepReviews(payload, offset)
                : step === 'pictures'
                  ? await stepPictures(payload, offset)
                  : await stepSchedule(payload)
  await saveState(payload, 'legacy-import', {
    at: new Date().toISOString(),
    step,
    offset,
    message: result.message,
    errors: result.errors.slice(0, 50),
    finished: result.next === null,
  })
  return result
}
