import { PROFESSIONS } from '../domain/professions.mjs'
import { getCatalog } from './catalog'

/** Быстрая ссылка под полем поиска: программа → каталог её курсов. */
export type SearchHint = { title: string; href: string }

/** Программа с числом курсов — плитка «По какой программе» на главной. */
export type ProgramLink = SearchHint & { courses: number }

/** Плитка профессии: число курсов и программы, которым чаще учат (до трёх). */
export type ProfessionLink = ProgramLink & { slug: string; programs: string[] }

const PROFESSION_PROGRAMS = 3

/** Сколько программ показывать под полем поиска. */
const HINTS_LIMIT = 6

/** Только имя производителя — не программа, в «Часто ищут» не показываем. */
const VENDOR_ONLY = /^(autodesk|nanosoft|bentley|trimble)$/i

/**
 * Программы, по которым на сайте есть курсы: сначала с ближайшими запусками (по числу таких
 * курсов), затем по числу курсов, при равенстве — порядок из админки. Без «Autodesk» в названии.
 */
export function coursePrograms(catalog: Awaited<ReturnType<typeof getCatalog>>): ProgramLink[] {
  const order = new Map(catalog.software.map((item, index) => [item.id, index]))
  const score = new Map<number, { launches: number; courses: number }>()
  for (const course of catalog.courses)
    for (const id of new Set(course.software)) {
      const current = score.get(id) ?? { launches: 0, courses: 0 }
      current.courses += 1
      if (course.next) current.launches += 1
      score.set(id, current)
    }
  return catalog.software
    .flatMap((item) => {
      const s = score.get(item.id)
      const title = item.title.replace(/^Autodesk\s+/i, '').trim()
      if (!s || !title || VENDOR_ONLY.test(title)) return []
      return [{ item, title, ...s }]
    })
    .sort(
      (a, b) =>
        b.launches - a.launches ||
        b.courses - a.courses ||
        (order.get(a.item.id) ?? 0) - (order.get(b.item.id) ?? 0),
    )
    .map(({ item, title, courses }) => ({
      title,
      href: `/courses?software=${item.slug}`,
      courses,
    }))
}

/** Профессии, для которых на сайте есть курсы, — плитки «Кем вы работаете?» на главной. */
export function courseProfessionLinks(
  catalog: Awaited<ReturnType<typeof getCatalog>>,
): ProfessionLink[] {
  return PROFESSIONS.flatMap((item) => {
    const courses = catalog.courses.filter((course) => course.professions.includes(item.slug))
    if (!courses.length) return []
    const tally = new Map<string, number>()
    for (const { program } of courses)
      if (program && !VENDOR_ONLY.test(program)) tally.set(program, (tally.get(program) ?? 0) + 1)
    const programs = [...tally]
      .sort((a, b) => b[1] - a[1])
      .slice(0, PROFESSION_PROGRAMS)
      .map(([name]) => name)
    return [
      {
        slug: item.slug,
        title: item.title,
        href: `/courses?who=${item.slug}`,
        courses: courses.length,
        programs,
      },
    ]
  })
}

/**
 * «Часто ищут» (поле в шапке, первый экран главной): опубликованные «Программы (ПО)», по которым
 * на сайте есть курсы. Сначала программы с ближайшими запусками (по числу таких курсов), затем
 * по числу курсов, при равенстве — порядок из админки. Программы без курсов не показываем.
 * Название без «Autodesk» — короче и как ищут люди.
 */
export async function getSearchHints(): Promise<SearchHint[]> {
  const catalog = await getCatalog()
  return coursePrograms(catalog)
    .slice(0, HINTS_LIMIT)
    .map(({ title, href }) => ({ title, href }))
}
