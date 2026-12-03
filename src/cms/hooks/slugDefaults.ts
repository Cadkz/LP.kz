import type { CollectionBeforeValidateHook, CollectionSlug, PayloadRequest } from 'payload'
import { freeSlug, slugFromTitle } from '../../domain/slug.mjs'

type Doc = Record<string, unknown> | undefined

/** Занят ли адрес другой записью той же коллекции. */
function slugTaken(collection: CollectionSlug, req: PayloadRequest, id: unknown) {
  return async (candidate: string) => {
    const { totalDocs } = await req.payload.count({
      collection,
      where: {
        and: [{ slug: { equals: candidate } }, ...(id ? [{ id: { not_equals: id } }] : [])],
      },
      req,
    })
    return totalDocs > 0
  }
}

/** Дата показа: при публикации без даты (создание или перевод из черновика) — сейчас. */
function fillPublishedAt(data: Record<string, unknown>, originalDoc: Doc, operation: string) {
  const status = data.status ?? originalDoc?.status
  const publishedAt = 'publishedAt' in data ? data.publishedAt : originalDoc?.publishedAt
  const becomesPublished = operation === 'create' || originalDoc?.status !== 'published'
  if (status === 'published' && !publishedAt && becomesPublished)
    data.publishedAt = new Date().toISOString()
}

/**
 * Адрес записи: пустой — из названия латиницей; у новой записи занятый адрес становится
 * свободным («-2», «-3»); у сохранённой занятый адрес — ошибка уникальности, чтобы не поменять
 * его молча. У новостей заодно дата показа (fillPublishedAt).
 */
export function slugDefaults(collection: CollectionSlug, fallback: string) {
  const hook: CollectionBeforeValidateHook = async ({ data, originalDoc, operation, req }) => {
    if (!data) return data
    const title = String(data.title ?? originalDoc?.title ?? '')
    const slug = String(data.slug ?? originalDoc?.slug ?? '').trim()
    const taken = slugTaken(collection, req, originalDoc?.id)
    if (!slug && title) data.slug = await freeSlug(slugFromTitle(title) || fallback, taken)
    else if (slug && operation === 'create') data.slug = await freeSlug(slug, taken)
    else if (data.slug != null) data.slug = slug
    if (collection === 'publications') fillPublishedAt(data, originalDoc, operation)
    return data
  }
  return hook
}
