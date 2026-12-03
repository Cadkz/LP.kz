import { remoteImageUrl } from '@/domain/remoteImage.mjs'
import { adminRequest, reply } from '@/lib/adminApi'
import { mediaStorageReady, saveRemoteImage } from '@/lib/remoteMedia'

/**
 * Картинка, вставленная в редактор текста с чужого сайта, → «Медиа» (как на cad.kz): сайт
 * показывает только картинки из «Медиа». Одна запись на адрес: повторная вставка берёт готовую.
 *
 * POST { url: 'https://…/picture.jpg', alt?: string } → { url, alt }
 */
export const maxDuration = 60

export async function POST(request: Request) {
  const checked = await adminRequest(request, 4_000, ['admin', 'editor'])
  if ('error' in checked) return checked.error
  const { payload, data } = checked
  if (!mediaStorageReady())
    return reply(
      { error: 'Хранилище картинок не подключено — загрузите файл с компьютера позже.' },
      503,
    )
  const url = remoteImageUrl(data.url)
  if (!url) return reply({ error: 'Эту картинку по ссылке не скачать.' }, 400)
  const alt = (typeof data.alt === 'string' ? data.alt.trim().slice(0, 200) : '') || 'Картинка'
  try {
    const saved = await saveRemoteImage(payload, url, alt, `paste:${url}`)
    return reply({ url: saved.url, alt: saved.alt })
  } catch (error) {
    console.error('Картинка по ссылке', url, error)
    return reply(
      { error: `Картинка не сохранилась: ${error instanceof Error ? error.message : 'ошибка'}.` },
      502,
    )
  }
}
