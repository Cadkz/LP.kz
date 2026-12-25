import { normalizeSearch } from '../domain/courseSearch.mjs'
import { searchAnswers } from '../domain/searchAnswers.mjs'
import { rankSearch, SUGGEST_LIMITS } from '../domain/siteSearch.mjs'
import {
  asksOffline,
  type CourseCard,
  courseSearchNames,
  FORMAT_SHORT,
  getCatalog,
  offlineCard,
} from './catalog'
import { getNews, type NewsItem } from './news'
import { getTrainers, type TrainerCardData } from './trainers'

/** Сколько новостей просматривать при поиске: старые акции искать незачем. */
const NEWS_DEPTH = 200

export type SiteSearchResult = {
  query: string
  /** Короткие ответы: профессия, «очно», «сертификат», «рассрочка». */
  answers: SearchSuggestion[]
  courses: CourseCard[]
  trainers: TrainerCardData[]
  news: NewsItem[]
}

/** Подсказка под полем поиска: строка со ссылкой и короткой пометкой справа или снизу. */
export type SearchSuggestion = { href: string; title: string; note: string | null }

export type SearchSuggestions = {
  query: string
  answers: SearchSuggestion[]
  courses: SearchSuggestion[]
  trainers: SearchSuggestion[]
  news: SearchSuggestion[]
  /** Нашлось больше, чем помещается в подсказки, — показать «Все результаты». */
  more: boolean
}

/**
 * Поиск по сайту: курсы (название, программы, темы, профессии — courseSearchNames), тренеры (имя, должность), новости
 * (название, анонс). Порядок — src/domain/siteSearch.mjs.
 */
export async function searchSite(query: string): Promise<SiteSearchResult> {
  if (!normalizeSearch(query)) return { query, answers: [], courses: [], trainers: [], news: [] }
  const [catalog, trainers, news] = await Promise.all([
    getCatalog(),
    getTrainers(),
    getNews(NEWS_DEPTH),
  ])
  const courses = rankSearch(
    query,
    catalog.courses.map((course) => ({
      ...(asksOffline(query) ? offlineCard(course) : course),
      names: courseSearchNames(catalog, course, query),
    })),
  )
  return {
    query,
    answers: searchAnswers(query),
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

/** Пометка курса в подсказке: ближайшая группа с её форматом или «Даты по заявке». */
function courseNote({ next, recorded }: CourseCard) {
  if (!next && recorded) return 'Курс в записи'
  return next ? `Старт ${next.period} · ${FORMAT_SHORT[next.format]}` : 'Даты по заявке'
}

/** Короткие подсказки под полем: несколько строк каждого вида. */
export async function suggestSite(query: string): Promise<SearchSuggestions> {
  const found = await searchSite(query)
  return {
    query,
    answers: found.answers,
    courses: found.courses.slice(0, SUGGEST_LIMITS.courses).map((course) => ({
      href: `/courses/${course.slug}`,
      title: course.shortTitle,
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
