import type { Payload } from 'payload'
import {
  REMOTE_IMAGE_MAX_BYTES,
  REMOTE_IMAGE_TYPES,
  remoteImageName,
  remoteImageUrl,
} from '../domain/remoteImage.mjs'

/**
 * Можно ли сохранять файлы в «Медиа»: подключено облачное хранилище (MEDIA_STORAGE=s3 или blob)
 * или сайт работает не на Vercel (локальная папка media). На Vercel без хранилища диск только
 * для чтения — картинки остаются ссылками на старый сайт.
 */
export function mediaStorageReady() {
  const storage = process.env.MEDIA_STORAGE
  if (storage === 's3' || storage === 'blob') return true
  return !process.env.VERCEL
}

/**
 * Картинка по ссылке → запись «Медиа» (одна на адрес: ключ переноса key). Вернёт адрес файла
 * на сайте и описание. Не картинка или слишком большая — ошибка с причиной.
 */
export async function saveRemoteImage(
  payload: Payload,
  url: string,
  alt: string,
  key: string,
): Promise<{ id: number; url: string; alt: string }> {
  const legacyKey = key.slice(0, 2100)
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
  if (ready?.url) return { id: ready.id, url: ready.url, alt: ready.alt ?? alt }
  const safe = remoteImageUrl(url)
  if (!safe) throw new Error('эту картинку по ссылке не скачать')
  const response = await fetch(safe, {
    signal: AbortSignal.timeout(20_000),
    headers: { accept: 'image/*' },
  })
  if (!response.ok) throw new Error(`сайт с картинкой ответил ${response.status}`)
  const mimetype = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() ?? ''
  if (!REMOTE_IMAGE_TYPES.includes(mimetype)) throw new Error('по ссылке не картинка')
  const data = Buffer.from(await response.arrayBuffer())
  if (data.length > REMOTE_IMAGE_MAX_BYTES) throw new Error('картинка больше 15 МБ')
  try {
    const media = await payload.create({
      collection: 'media',
      data: { alt: alt.slice(0, 200) || 'Картинка', legacyKey },
      file: { data, mimetype, name: remoteImageName(safe, mimetype), size: data.length },
      depth: 0,
      overrideAccess: true,
    })
    return { id: media.id, url: media.url ?? '', alt: media.alt ?? alt }
  } catch (error) {
    // Ту же картинку только что сохранил соседний запрос — берём готовую.
    const again = await found()
    if (again?.url) return { id: again.id, url: again.url, alt: again.alt ?? alt }
    throw error
  }
}
