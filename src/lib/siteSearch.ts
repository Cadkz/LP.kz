import { normalizeSearch } from '../domain/courseSearch.mjs'
import { rankSearch, SUGGEST_LIMITS } from '../domain/siteSearch.mjs'
import { type CourseCard, FORMAT_SHORT, getCatalog } from './catalog'
import { getNews, type NewsItem } from './news'
import { getTrainers, type TrainerCardData } from './trainers'

/** Сколько новостей просматривать при поиске: старые акции искать незачем. */
const NEWS_DEPTH = 200

export type SiteSearchResult = {
  query: string
  courses: CourseCard[]
  trainers: TrainerCardData[]
  news: NewsItem[]
}

/** Подсказка под полем поиска: строка со ссылкой и короткой пометкой справа или снизу. */
export type SearchSuggestion = { href: string; title: string; note: string | null }

export type SearchSuggestions = {
  query: string
  courses: SearchSuggestion[]
  trainers: SearchSuggestion[]
  news: SearchSuggestion[]
  /** Нашлось больше, чем помещается в подсказки, — показать «Все результаты». */
  more: boolean
}

/**
 * Поиск по сайту: курсы (название, программы, темы), тренеры (имя, должность), новости
 * (название, анонс). Порядок — src/domain/siteSearch.mjs.
 */
export async function searchSite(query: string): Promise<SiteSearchResult> {
  if (!normalizeSearch(query)) return { query, courses: [], trainers: [], news: [] }
  const [catalog, trainers, news] = await Promise.all([
    getCatalog(),
    getTrainers(),
    getNews(NEWS_DEPTH),
  ])
  const softwareTitles = new Map(catalog.software.map((s) => [s.id, s.title]))
  const topicTitles = new Map(catalog.topics.map((t) => [t.id, t.title]))
  const courses = rankSearch(
    query,
    catalog.courses.map((course) => ({
      ...course,
      names: [
        ...course.software.flatMap((id) => softwareTitles.get(id) ?? []),
        ...course.topics.flatMap((id) => topicTitles.get(id) ?? []),
      ],
    })),
  )
  return {
    query,
    courses,
    trainers: rankSearch(
      query,
      trainers.map((t) => ({ ...t, names: t.position ? [t.position] : [] })),
    ),
    news: rankSearch(
      query,
      news.map((n) => ({ ...n, names: n.excerpt ? [n.excerpt] : [] })),
    ),
  }
}

/** Пометка курса в подсказке: ближайший старт или «Даты по заявке», и формат. */
function courseNote(course: CourseCard) {
  const when = course.next ? `Старт ${course.next.period}` : 'Даты по заявке'
  const formats = course.formats
    .map((f) => FORMAT_SHORT[f])
    .join(' и ')
    .toLowerCase()
  return formats ? `${when} · ${formats[0]?.toUpperCase()}${formats.slice(1)}` : when
}

/** Короткие подсказки под полем: несколько строк каждого вида. */
export async function suggestSite(query: string): Promise<SearchSuggestions> {
  const found = await searchSite(query)
  return {
    query,
    courses: found.courses.slice(0, SUGGEST_LIMITS.courses).map((course) => ({
      href: `/courses/${course.slug}`,
      title: course.title,
      note: courseNote(course),
    })),
    trainers: found.trainers.slice(0, SUGGEST_LIMITS.trainers).map((trainer) => ({
      href: `/trainers/${trainer.slug}`,
      title: trainer.title,
      note: trainer.position,
    })),
    news: found.news.slice(0, SUGGEST_LIMITS.news).map((item) => ({
      href: `/news/${item.slug}`,
      title: item.title,
      note: item.date,
    })),
    more:
      found.courses.length > SUGGEST_LIMITS.courses ||
      found.trainers.length > SUGGEST_LIMITS.trainers ||
      found.news.length > SUGGEST_LIMITS.news,
  }
}
