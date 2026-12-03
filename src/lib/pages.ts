import { cms } from './payload'

/** Опубликованная текстовая страница по коду («about», «oferta», «requisites»). */
export async function getPage(slug: string) {
  const payload = await cms()
  const { docs } = await payload.find({
    collection: 'pages',
    where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
    limit: 1,
    depth: 0,
  })
  return docs[0] ?? null
}
