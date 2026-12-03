import type { Payload } from 'payload'
import { OLD_SITE } from '@/domain/legacyPages.mjs'
import { legacyAddress, sitemapLocs } from '@/domain/legacyRoutes.mjs'
import { loadState, saveState } from './integrations'
import { resolveLegacy } from './legacy'

/** Строка проверки: старый адрес, куда ведёт и как найдено (same — та же страница нового сайта). */
export type OldAddressRow = { from: string; to: string; how: 'manual' | 'record' | 'rule' | 'same' }
export type OldAddressesState = {
  at: string
  /** Откуда список: прочитан со старого сайта сейчас или взят сохранённый. */
  source: 'downloaded' | 'stored'
  note?: string
  rows: OldAddressRow[]
}

export const OLD_ADDRESSES_KEY = 'old-addresses'
const FETCH_MS = 20_000
const MAX_MAPS = 30
const MAX_ADDRESSES = 3000
const BATCH = 8

async function fetchText(url: string) {
  const response = await fetch(url, {
    cache: 'no-store',
    redirect: 'follow',
    signal: AbortSignal.timeout(FETCH_MS),
    headers: { 'user-agent': 'l-p.kz new site (old addresses check)' },
  })
  if (!response.ok) throw new Error(`${url} ответил ${response.status}`)
  return response.text()
}

/** Адреса из карты старого сайта: оглавление sitemap.xml и карты разделов. */
async function downloadOldSitemap(sitemapUrl: string) {
  const root = await fetchText(sitemapUrl)
  const locs = sitemapLocs(root)
  if (!/<sitemapindex/i.test(root)) return locs
  const maps = locs.filter((loc) => /\.xml(\?|$)/i.test(loc)).slice(0, MAX_MAPS)
  const parts = await Promise.all(maps.map((map) => fetchText(map).then(sitemapLocs)))
  return parts.flat()
}

/**
 * Старый адрес из карты сайта в виде «путь?параметры» — или null, если это не адрес l-p.kz или
 * адрес нового сайта (после переезда карта l-p.kz — уже новая, её адреса в список не попадают).
 */
function oldPath(link: string) {
  let url: URL
  try {
    url = new URL(link)
  } catch {
    return null
  }
  if (!/^(www\.)?l-p\.kz$/i.test(url.hostname)) return null
  const path = `${url.pathname}${url.search}`
  if (legacyAddress(url.pathname, url.search)) return path
  // Разделы старого сайта, у которых новый адрес тот же (/about/, /schedule/): только со слешем.
  return url.pathname === '/' || url.pathname.endsWith('/') ? path : null
}

/** Куда ведёт один старый адрес. */
async function rowFor(payload: Payload, path: string): Promise<OldAddressRow> {
  const url = new URL(path, OLD_SITE)
  const address = legacyAddress(url.pathname, url.search)
  if (!address) {
    const same = url.pathname.replace(/(.)\/+$/, '$1')
    return { from: path, to: `${same}${url.search}`, how: 'same' }
  }
  const { target, how } = await resolveLegacy(payload, address, url.search)
  return { from: path, to: target, how }
}

/**
 * Проверка старых адресов (страница админки «Старые адреса»): читает карту старого l-p.kz,
 * добавляет адреса к уже сохранённым (список только растёт — после переезда старой карты уже не
 * будет) и для каждого находит, куда он ведёт на новом сайте.
 */
export async function checkOldAddresses(payload: Payload, sitemapUrl = `${OLD_SITE}/sitemap.xml`) {
  const stored = await loadState<OldAddressesState>(payload, OLD_ADDRESSES_KEY).catch(() => null)
  const known = new Set(stored?.rows.map((row) => row.from) ?? [])
  let source: OldAddressesState['source'] = 'stored'
  let note: string | undefined
  try {
    const fresh = (await downloadOldSitemap(sitemapUrl)).flatMap((loc) => oldPath(loc) ?? [])
    const before = known.size
    for (const path of fresh) known.add(path)
    source = 'downloaded'
    note = `В карте старого сайта ${fresh.length} старых адресов, новых для списка — ${known.size - before}.`
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'ошибка'
    note = `Карта старого сайта не прочиталась (${reason}) — проверен сохранённый список.`
    if (!known.size) throw new Error(note)
  }
  const paths = [...known].slice(0, MAX_ADDRESSES)
  const rows: OldAddressRow[] = []
  for (let i = 0; i < paths.length; i += BATCH)
    rows.push(...(await Promise.all(paths.slice(i, i + BATCH).map((p) => rowFor(payload, p)))))
  // Сначала то, что стоит проверить глазами: общие страницы, затем ручные, затем найденные записи.
  const order = { rule: 0, manual: 1, record: 2, same: 3 }
  rows.sort((a, b) => order[a.how] - order[b.how] || a.from.localeCompare(b.from))
  const state: OldAddressesState = { at: new Date().toISOString(), source, note, rows }
  await saveState(payload, OLD_ADDRESSES_KEY, state)
  return state
}
