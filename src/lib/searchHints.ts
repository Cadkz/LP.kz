import { cms } from './payload'

/** Быстрая ссылка под полем поиска: программа → каталог её курсов. */
export type SearchHint = { title: string; href: string }

/** Сколько программ показывать под полем поиска. */
const HINTS_LIMIT = 6

/**
 * Программы для быстрых ссылок под полем поиска (панель из шапки, первый экран главной):
 * опубликованные «Программы (ПО)» в порядке, заданном в админке.
 */
export async function getSearchHints(): Promise<SearchHint[]> {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'software',
    where: { status: { equals: 'published' } },
    sort: 'order',
    limit: HINTS_LIMIT,
    depth: 0,
  })
  return docs.map((doc) => ({
    title: doc.title,
    href: `/courses?software=${doc.slug ?? doc.id}`,
  }))
}
