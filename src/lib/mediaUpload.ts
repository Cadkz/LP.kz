/** Загрузка картинки в «Медиа» из админки (вставка и перетаскивание в редактор текста). */

type MediaDoc = { url?: string | null; alt?: string | null }

/** Картинка с компьютера или из буфера → «Медиа» (как загрузка в разделе «Медиа»). */
export async function uploadImage(file: File): Promise<{ url: string; alt: string }> {
  const alt =
    file.name
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .trim() || 'Картинка'
  const form = new FormData()
  form.append('file', file)
  form.append('_payload', JSON.stringify({ alt }))
  const response = await fetch('/api/media', { method: 'POST', body: form, credentials: 'include' })
  const data = (await response.json().catch(() => null)) as {
    doc?: MediaDoc
    errors?: { message?: string }[]
  } | null
  const url = data?.doc?.url
  if (!response.ok || !url)
    throw new Error(
      data?.errors?.[0]?.message ?? `Картинка не загрузилась (ответ ${response.status}).`,
    )
  return { url, alt: data?.doc?.alt ?? alt }
}

/** Картинка с чужого сайта по ссылке → «Медиа»: скачивает сервер (браузеру чужой сайт не отдаст). */
export async function saveRemoteImage(
  url: string,
  alt: string,
): Promise<{ url: string; alt: string }> {
  const response = await fetch('/api/admin/media-from-url', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ url, alt }),
    credentials: 'include',
  })
  const data = (await response.json().catch(() => null)) as {
    url?: string
    alt?: string
    error?: string
  } | null
  if (!response.ok || !data?.url)
    throw new Error(data?.error ?? `Картинка не скачалась (ответ ${response.status}).`)
  return { url: data.url, alt: data.alt ?? alt }
}
