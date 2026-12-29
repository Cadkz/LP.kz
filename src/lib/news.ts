import type { Where } from 'payload'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { onHomePage } from '@/domain/newsDates.mjs'
import { newsTopic } from '@/domain/newsTopic.mjs'
import type { Media, Publication } from '../../payload-types'
import { cms } from './payload'

export type NewsItem = {
  slug: string
  title: string
  excerpt: string | null
  date: string | null
  dateIso: string | null
  kind: Publication['kind']
  kindLabel: string
  /** Тема для карточки: «Курс», «Семинар», «Акция»… */
  topic: string
  cover: { url: string; alt: string } | null
}

const KIND_LABELS: Record<Publication['kind'], string> = {
  news: 'Новость',
  promotion: 'Акция',
  article: 'Статья',
}

/** Дата по-русски: 3 декабря 2026. Время Казахстана. */
export function formatDate(iso: string | null | undefined): string | null {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Almaty',
  }).format(date)
}

/** Обложка: своя из «Медиа», иначе со старого сайта (пока картинки не переехали). */
function coverOf(doc: Publication): NewsItem['cover'] {
  const media = doc.cover && typeof doc.cover === 'object' ? (doc.cover as Media) : null
  if (media?.url) return { url: media.url, alt: media.alt }
  return doc.coverUrl ? { url: doc.coverUrl, alt: doc.title } : null
}

function toItem(doc: Publication): NewsItem {
  return {
    slug: doc.slug ?? String(doc.id),
    title: doc.title,
    excerpt: doc.excerpt ?? null,
    date: formatDate(doc.publishedAt),
    dateIso: doc.publishedAt ?? null,
    kind: doc.kind,
    kindLabel: KIND_LABELS[doc.kind],
    topic: newsTopic(doc),
    cover: coverOf(doc),
  }
}

/** Опубликованное и уже наступившее: «Показывать с» не в будущем. */
export function visibleNow(): Where[] {
  return [
    { status: { equals: 'published' } },
    { publishedAt: { less_than_equal: new Date().toISOString() } },
  ]
}

/** Последние новости и акции, новые сверху. */
export async function getNews(limit = 24): Promise<NewsItem[]> {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'publications',
    where: { and: visibleNow() },
    sort: '-publishedAt',
    limit,
    depth: 1,
  })
  return docs.map(toItem)
}

/** Сколько свежих новостей просматриваем, чтобы набрать на главную непрошедшие. */
const HOME_LOOK = 20

/**
 * Новости главной: последние, но без приглашений на старты, которые уже прошли (аудит 28.12.2026, № 31).
 * Сами новости остаются в разделе «Новости».
 */
export async function getHomeNews(limit: number): Promise<NewsItem[]> {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'publications',
    where: { and: visibleNow() },
    sort: '-publishedAt',
    limit: HOME_LOOK,
    depth: 1,
  })
  const today = astanaToday()
  return docs
    .filter((doc) =>
      onHomePage(
        {
          text: [doc.title, doc.excerpt, doc.body].filter(Boolean).join('\n'),
          published: dateToDay(doc.publishedAt),
          homeUntil: dateToDay(doc.homeUntil) || null,
        },
        today,
      ),
    )
    .slice(0, limit)
    .map(toItem)
}

/** Новостей в списке сразу (первая — крупно, остальные по три в ряд) и по «Показать ещё». */
export const NEWS_FIRST = 13
export const NEWS_STEP = 12

/** Список новостей страницы «Новости» и сколько их всего. */
export async function getNewsPage(show: number) {
  const payload = await cms()
  const { docs, totalDocs } = await payload.find({
    collection: 'publications',
    where: { and: visibleNow() },
    sort: '-publishedAt',
    limit: show,
    depth: 1,
  })
  return { items: docs.map(toItem), total: totalDocs }
}

/** Новость по адресу; черновик и будущая — как не найденная. */
export async function getNewsItem(slug: string) {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'publications',
    where: { and: [{ slug: { equals: slug } }, ...visibleNow()] },
    limit: 1,
    depth: 1,
  })
  const doc = docs[0]
  return doc ? { ...toItem(doc), body: doc.body ?? null, seo: doc.seo ?? null } : null
}
