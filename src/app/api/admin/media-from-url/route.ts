import {
  REMOTE_IMAGE_MAX_BYTES,
  REMOTE_IMAGE_TYPES,
  remoteImageName,
  remoteImageUrl,
} from '@/domain/remoteImage.mjs'
import { adminRequest, reply } from '@/lib/adminApi'

/**
 * Картинка, вставленная в редактор текста с чужого сайта, → «Медиа» (решение владельца
 * 09.11.2026): сайт показывает только картинки из «Медиа». Одна запись на адрес: повторная
 * вставка той же картинки берёт готовую.
 *
 * POST { url: 'https://…/picture.jpg', alt?: string } → { url, alt }
 */
export const maxDuration = 60

export async function POST(request: Request) {
  const checked = await adminRequest(request, 4_000, ['admin', 'editor'])
  if ('error' in checked) return checked.error
  const { payload, data } = checked
  const url = remoteImageUrl(data.url)
  if (!url) return reply({ error: 'Эту картинку по ссылке не скачать.' }, 400)
  const alt = (typeof data.alt === 'string' ? data.alt.trim().slice(0, 200) : '') || 'Картинка'
  const legacyKey = `paste:${url}`.slice(0, 2100)
  const found = async () =>
    (
      await payload.find({
        collection: 'media',
        where: { legacyKey: { equals: legacyKey } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
    ).docs[0]
  const ready = await found()
  if (ready?.url) return reply({ url: ready.url, alt: ready.alt ?? alt })

  let response: Response
  try {
    response = await fetch(url, {
      signal: AbortSignal.timeout(20_000),
      headers: { accept: 'image/*' },
    })
  } catch {
    return reply({ error: 'Сайт с картинкой не ответил.' }, 502)
  }
  if (!response.ok) return reply({ error: `Сайт с картинкой ответил ${response.status}.` }, 502)
  const mimetype = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() ?? ''
  if (!REMOTE_IMAGE_TYPES.includes(mimetype))
    return reply({ error: 'По ссылке не картинка JPG, PNG, GIF, WebP или AVIF.' }, 415)
  if (Number(response.headers.get('content-length') ?? 0) > REMOTE_IMAGE_MAX_BYTES)
    return reply({ error: 'Картинка больше 15 МБ.' }, 413)
  const file = Buffer.from(await response.arrayBuffer())
  if (file.length > REMOTE_IMAGE_MAX_BYTES) return reply({ error: 'Картинка больше 15 МБ.' }, 413)

  try {
    const media = await payload.create({
      collection: 'media',
      data: { alt, legacyKey },
      file: { data: file, mimetype, name: remoteImageName(url, mimetype), size: file.length },
      depth: 0,
      overrideAccess: true,
    })
    return reply({ url: media.url, alt: media.alt ?? alt })
  } catch (error) {
    // Ту же картинку только что сохранил соседний запрос — берём готовую.
    const again = await found()
    if (again?.url) return reply({ url: again.url, alt: again.alt ?? alt })
    console.error('Картинка по ссылке', url, error)
    return reply({ error: 'Картинка не сохранилась в «Медиа».' }, 500)
  }
}
