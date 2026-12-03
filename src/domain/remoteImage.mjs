// Картинки, вставленные в редактор текста с чужих сайтов («Копировать картинку», кусок страницы
// с картинками). Сайт показывает только картинки из «Медиа», поэтому такие картинки скачиваются
// в «Медиа» сразу при вставке (решение владельца 09.11.2026).

import { MEDIA_TYPE_BY_EXT } from './mediaTypes.mjs'

/** Самая большая картинка, которую скачиваем по ссылке: 15 МБ. */
export const REMOTE_IMAGE_MAX_BYTES = 15 * 1024 * 1024

/** Форматы картинок по ссылке. SVG с чужого сайта не берём: в нём может быть скрипт. */
export const REMOTE_IMAGE_TYPES = Object.values(MEDIA_TYPE_BY_EXT).filter(
  (type) => type !== 'image/svg+xml',
)

/**
 * Адрес картинки уже наш: «Медиа» на этом сайте или в хранилище Vercel Blob.
 * @param {string} src
 * @param {string} origin адрес сайта, где открыта админка
 */
export function isOwnImage(src, origin) {
  let url
  try {
    url = new URL(src, origin)
  } catch {
    return true
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return true
  return url.origin === new URL(origin).origin || url.hostname.endsWith('.blob.vercel-storage.com')
}

/**
 * Адрес чужой картинки, который можно скачать на сервере, или null. Только http(s) на обычное
 * доменное имя: без адресов-цифр, localhost и внутренних имён, без логина в адресе.
 * @param {unknown} value
 */
export function remoteImageUrl(value) {
  if (typeof value !== 'string' || value.length > 2000) return null
  let url
  try {
    url = new URL(value)
  } catch {
    return null
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null
  if (url.username || url.password || url.port) return null
  const host = url.hostname.toLowerCase()
  if (!host.includes('.') || host.startsWith('[') || /^[\d.]+$/.test(host)) return null
  if (/(^|\.)(localhost|local|internal|lan|home|corp)$/.test(host)) return null
  return url.toString()
}

/**
 * Имя файла для «Медиа» по адресу и типу: последняя часть адреса, расширение по типу.
 * @param {string} url
 * @param {string} mimetype
 */
export function remoteImageName(url, mimetype) {
  const ext = Object.entries(MEDIA_TYPE_BY_EXT).find(([, type]) => type === mimetype)?.[0] ?? '.jpg'
  let base = ''
  try {
    base = decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '')
  } catch {
    base = ''
  }
  const stem = base
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
  return `${stem || 'kartinka'}${ext}`
}
