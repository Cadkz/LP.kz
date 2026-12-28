import { closedTitle } from '../domain/closedGroup.mjs'
import { normalizeSearch } from '../domain/courseSearch.mjs'
import { correctQuestion, courseQuery, searchAnswers } from '../domain/searchAnswers.mjs'
import { rankSearch, SUGGEST_LIMITS } from '../domain/siteSearch.mjs'
import {
  asksOffline,
  type CourseCard,
  courseOwnNames,
  courseSearchNames,
  FORMAT_SHORT,
  fixCourseQuery,
  getCatalog,
  offlineCard,
} from './catalog'
import { getContacts } from './contacts'
import { getNews, type NewsItem } from './news'
import { cms } from './payload'
import { loadPaymentSettings } from './paymentSettings'
import { getTrainers, type TrainerCardData } from './trainers'

/** Сколько новостей просматривать при поиске: старые акции искать незачем. */
const NEWS_DEPTH = 200

export type SiteSearchResult = {
  query: string
  /** Исправили опечатку — по какому слову искали: «автокат» → «автокад». */
  fixed: string | null
  /** Короткие ответы: профессия, «очно», «рассрочка», «возврат», «адрес», «цена»… */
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
 * (название, анонс). Порядок — src/domain/siteSearch.mjs. Опечатка исправляется, только когда такого слова
 * нет ни в курсах, ни у тренеров и новостей: фамилию тренера названием программы не подменяем.
 */
export async function searchSite(query: string): Promise<SiteSearchResult> {
  if (!normalizeSearch(query))
    return { query, fixed: null, answers: [], courses: [], trainers: [], news: [] }
  const [catalog, trainers, news, contacts, payment] = await Promise.all([
    getCatalog(),
    getTrainers(),
    getNews(NEWS_DEPTH),
    getContacts(),
    cms().then(loadPaymentSettings),
  ])
  const question = correctQuestion(query)
  const facts = {
    phone: contacts.callPhone?.label ?? null,
    address: contacts.address,
    hours: contacts.hours,
    cancelDays: payment.booking.cancelDays,
    times: catalog.courses.flatMap(({ next }) =>
      next?.state === 'sale' && next.time ? [next.time] : [],
    ),
  }
  const people = trainers.map((t) => ({ ...t, names: t.position ? [t.position] : [] }))
  const items = news.map((n) => ({ ...n, names: n.excerpt ? [n.excerpt] : [] }))
  /** Всё найденное по одному написанию запроса. */
  const find = (text: string) => ({
    courses: rankSearch(
      text,
      catalog.courses.map((course) => ({
        ...(asksOffline(text) ? offlineCard(course) : course),
        state: course.next?.state ?? null,
        own: courseOwnNames(course),
        names: courseSearchNames(catalog, course, text),
      })),
    ),
    trainers: rankSearch(text, people),
    news: rankSearch(text, items),
  })
  const answers = searchAnswers(query, facts)
  const { text, fixed } = fixCourseQuery(catalog, query)
  const plain = { courses: [], trainers: [], news: [] }
  // «Возрат» — это «возврат», а не похожее слово из названия курса.
  if (!answers.length && question && fixCourseQuery(catalog, question).text === null)
    return { query, fixed: question, answers: searchAnswers(question, facts), ...plain }
  if (!text) return { query, fixed: null, answers, ...plain }
  if (!fixed) return { query, fixed: null, answers, ...find(text) }
  const exact = find(courseQuery(query) ?? query)
  if (exact.trainers.length || exact.news.length || exact.courses.length)
    return { query, fixed: null, answers, ...exact }
  return {
    query,
    fixed,
    answers: answers.length ? answers : searchAnswers(fixed, facts),
    ...find(text),
  }
}

/** Пометка курса в подсказке: ближайшая группа с её форматом или «Даты по заявке». */
function courseNote({ next, recorded, closed }: CourseCard) {
  if (!next && recorded) return 'Курс в записи'
  if (closed) return closedTitle(closed)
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
