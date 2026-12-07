import { getCatalog } from './catalog'

/** Быстрая ссылка под полем поиска: программа → каталог её курсов. */
export type SearchHint = { title: string; href: string }

/** Сколько программ показывать под полем поиска. */
const HINTS_LIMIT = 6

/** Только имя производителя — не программа, в «Часто ищут» не показываем. */
const VENDOR_ONLY = /^(autodesk|nanosoft|bentley|trimble)$/i

/**
 * «Часто ищут» (поле в шапке, первый экран главной): опубликованные «Программы (ПО)», по которым
 * на сайте есть курсы. Сначала программы с ближайшими запусками (по числу таких курсов), затем
 * по числу курсов, при равенстве — порядок из админки. Программы без курсов не показываем.
 * Название без «Autodesk» — короче и как ищут люди.
 */
export async function getSearchHints(): Promise<SearchHint[]> {
  const catalog = await getCatalog()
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
    .slice(0, HINTS_LIMIT)
    .map(({ item, title }) => ({ title, href: `/courses?software=${item.slug}` }))
}
