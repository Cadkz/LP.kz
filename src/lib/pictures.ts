import type { Payload } from 'payload'
import type { Media } from '../../payload-types'

/** Картинка, готовая для next/image: адрес, описание и исходные размеры (как на cad.kz). */
export type Picture = { url: string; alt: string; width: number; height: number }

/** Запись «Медиа» → картинка. Без адреса или размеров картинку не показываем. */
export function toPicture(value: number | Media | null | undefined, alt?: string): Picture | null {
  if (!value || typeof value === 'number') return null
  if (!value.url || !value.width || !value.height) return null
  return { url: value.url, alt: value.alt || alt || '', width: value.width, height: value.height }
}

/** Имя файла «Медиа» из адреса /api/media/file/<имя>. */
export function mediaFilename(src: string) {
  const match = /^\/api\/media\/file\/([^/?#]+)/.exec(src)
  if (!match?.[1]) return null
  try {
    return decodeURIComponent(match[1])
  } catch {
    return null
  }
}

/**
 * Картинки из текста: размеры берутся из «Медиа» одним запросом. Картинки, которой в «Медиа»
 * нет (например, ещё на старом сайте), в тексте не показываем.
 */
export async function bodyPictures(
  payload: Payload,
  sources: string[],
): Promise<Map<string, Picture>> {
  const byName = new Map<string, string>()
  for (const src of sources) {
    const name = mediaFilename(src)
    if (name) byName.set(name, src)
  }
  if (!byName.size) return new Map()
  const { docs } = await payload.find({
    collection: 'media',
    where: { filename: { in: [...byName.keys()] } },
    limit: byName.size,
    depth: 0,
    pagination: false,
  })
  const result = new Map<string, Picture>()
  for (const media of docs) {
    const src = media.filename ? byName.get(media.filename) : undefined
    const picture = toPicture(media)
    if (src && picture) result.set(src, picture)
  }
  return result
}
