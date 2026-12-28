import type { Where } from 'payload'
import { courseProfessions, PROFESSIONS } from '@/domain/professions.mjs'
import { sitemapIndexXml, urlsetXml } from '@/domain/sitemapXml.mjs'
import { visibleNow } from './news'
import { cms } from './payload'
import { siteUrl } from './seo'

/**
 * Карта сайта оглавлением, как на cad.kz: /sitemap.xml — оглавление, в нём карты разделов
 * /sitemap/<раздел>.xml (src/app/sitemap.xml и src/app/sitemap/[section]). Строится из базы при
 * каждом запросе: новый курс, тренер или новость попадают в карту сразу. Адрес /sitemap.xml —
 * тот же, что у старого l-p.kz: в Search Console и Вебмастере ничего менять не нужно.
 */
export const SITEMAP_SECTIONS = ['pages', 'courses', 'trainers', 'news'] as const
export type SitemapSection = (typeof SITEMAP_SECTIONS)[number]

export const isSitemapSection = (value: string): value is SitemapSection =>
  (SITEMAP_SECTIONS as readonly string[]).includes(value)

type Entry = { url: string; lastModified?: string; priority: number }

const published: Where = { status: { equals: 'published' } }

function entry(path: string, priority: number, lastModified?: string | null): Entry {
  return {
    url: `${siteUrl()}${path}`,
    priority,
    ...(lastModified ? { lastModified } : {}),
  }
}

/** Главная, разделы и текстовые страницы («О центре», оферта, реквизиты). */
async function pagesSection(): Promise<Entry[]> {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'pages',
    where: published,
    pagination: false,
    depth: 0,
    select: { slug: true, updatedAt: true },
  })
  const pages = docs.flatMap((page) =>
    page.slug
      ? [
          entry(
            page.slug === 'about' || page.slug === 'certification'
              ? `/${page.slug}`
              : `/about/${page.slug}`,
            0.4,
            page.updatedAt,
          ),
        ]
      : [],
  )
  return [
    entry('/', 1),
    entry('/courses', 0.9),
    entry('/schedule', 0.9),
    entry('/trainers', 0.6),
    entry('/companies', 0.6),
    entry('/reviews', 0.5),
    entry('/news', 0.5),
    entry('/contacts', 0.5),
    ...pages,
  ]
}

/** Курсы, а также каталог по темам и программам — только там, где есть курсы. */
async function coursesSection(): Promise<Entry[]> {
  const payload = await cms()
  const [courses, topics, software] = await Promise.all([
    payload.find({
      collection: 'courses',
      where: published,
      pagination: false,
      depth: 0,
      select: { slug: true, title: true, updatedAt: true, topics: true, software: true },
    }),
    payload.find({
      collection: 'course-topics',
      where: published,
      pagination: false,
      depth: 0,
      select: { slug: true },
    }),
    payload.find({
      collection: 'software',
      where: published,
      pagination: false,
      depth: 0,
      select: { slug: true },
    }),
  ])
  const ids = (list: unknown) =>
    (Array.isArray(list) ? list : []).map((item) =>
      item && typeof item === 'object' && 'id' in item ? item.id : item,
    )
  const used = {
    topics: new Set(courses.docs.flatMap((course) => ids(course.topics))),
    software: new Set(courses.docs.flatMap((course) => ids(course.software))),
  }
  // Каталог по профессии (/courses?who=…) — где есть курсы.
  const slugs = (docs: { id: number; slug?: string | null }[], list: unknown) => {
    const own = new Set(ids(list))
    return docs.flatMap((doc) => (doc.slug && own.has(doc.id) ? [doc.slug] : []))
  }
  const professions = new Set(
    courses.docs.flatMap((course) =>
      courseProfessions({
        title: course.title,
        topics: slugs(topics.docs, course.topics),
        software: slugs(software.docs, course.software),
      }),
    ),
  )
  const filters = [
    ...PROFESSIONS.flatMap((item) =>
      professions.has(item.slug) ? [entry(`/courses?who=${item.slug}`, 0.7)] : [],
    ),
    ...topics.docs.flatMap((t) =>
      t.slug && used.topics.has(t.id) ? [entry(`/courses?topic=${t.slug}`, 0.7)] : [],
    ),
    ...software.docs.flatMap((s) =>
      s.slug && used.software.has(s.id) ? [entry(`/courses?software=${s.slug}`, 0.7)] : [],
    ),
  ]
  return [
    ...courses.docs.flatMap((course) =>
      course.slug ? [entry(`/courses/${course.slug}`, 0.8, course.updatedAt)] : [],
    ),
    ...filters,
  ]
}

/** Резюме тренеров. */
async function trainersSection(): Promise<Entry[]> {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'trainers',
    where: published,
    pagination: false,
    depth: 0,
    select: { slug: true, updatedAt: true },
  })
  return docs.flatMap((trainer) =>
    trainer.slug ? [entry(`/trainers/${trainer.slug}`, 0.5, trainer.updatedAt)] : [],
  )
}

/** Новости и акции, которые уже видны на сайте. */
async function newsSection(): Promise<Entry[]> {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'publications',
    where: { and: visibleNow() },
    sort: '-publishedAt',
    pagination: false,
    depth: 0,
    select: { slug: true, updatedAt: true },
  })
  return docs.flatMap((item) =>
    item.slug ? [entry(`/news/${item.slug}`, 0.4, item.updatedAt)] : [],
  )
}

const BUILDERS: Record<SitemapSection, () => Promise<Entry[]>> = {
  pages: pagesSection,
  courses: coursesSection,
  trainers: trainersSection,
  news: newsSection,
}

/** Карта одного раздела (urlset). */
export async function sectionSitemap(section: SitemapSection) {
  return urlsetXml(await BUILDERS[section]())
}

/** Оглавление: ссылки на карты разделов. */
export function sitemapIndex() {
  return sitemapIndexXml(
    SITEMAP_SECTIONS.map((section) => ({ url: `${siteUrl()}/sitemap/${section}.xml` })),
  )
}
