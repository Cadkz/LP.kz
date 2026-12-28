// @ts-check
/**
 * Старые адреса l-p.kz (1С-Битрикс): какие адреса старые и куда они ведут, если на новом сайте
 * не нашлось записи с таким «Прежним адресом». Чистые функции без базы и Next.js. Виды адресов
 * сверены с картой старого сайта (sitemap.xml l-p.kz, 04.12.2026): курсы, темы каталога,
 * тренеры, отзывы, новости, вакансии, производители, текстовые страницы, семинары и вебинары.
 */
import { OLD_SITE } from './legacyPages.mjs'

/**
 * Заголовок, в котором src/proxy.ts передаёт обработчику старый адрес как был (путь и параметры).
 * Заголовок из самого запроса proxy заменяет, а обработчик напрямую не открывается.
 */
export const LEGACY_HEADER = 'x-lp-legacy'

/** Внутренний адрес обработчика старых адресов (src/app/legacy-address/route.ts). */
export const LEGACY_ROUTE = '/legacy-address'

/** Ключ переноса темы «Бесплатные курсы и семинары» (th=154): туда ведут семинары и вебинары. */
export const FREE_TOPIC_KEY = 'lp-th-154'

/**
 * @typedef {{
 *   key: string,
 *   records: string[],
 *   topicKeys: string[],
 *   fallback: string,
 * }} LegacyAddress
 * key — старый адрес в одном написании (путь в нижнем регистре и нужные параметры), records — как этот адрес может
 * быть записан в «Прежнем адресе» записей, topicKeys — ключи переноса тем, fallback — общая
 * страница нового сайта, если записи не нашлось.
 */

/**
 * Путь без домена, раскодированный, с одним ведущим слешем и без повторов слешей.
 * @param {string} pathname
 */
export function cleanPath(pathname) {
  let path = String(pathname || '/')
  try {
    path = decodeURIComponent(path)
  } catch {
    // Битая кодировка: оставляем как есть, такой адрес просто не совпадёт ни с одним правилом.
  }
  return `/${path}`.replace(/\/{2,}/g, '/')
}

/**
 * Параметры адреса: имена без учёта регистра (у Битрикса бывают ID и id), первое значение.
 * @param {string} search
 */
function queryOf(search) {
  /** @type {Map<string, string>} */
  const query = new Map()
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''))
  for (const [name, value] of params) {
    const lower = name.toLowerCase()
    if (!query.has(lower)) query.set(lower, value.trim())
  }
  return query
}

/**
 * Номер из параметра: только цифры, иначе null.
 * @param {Map<string, string>} query
 * @param {string} name
 */
function numberParam(query, name) {
  const value = query.get(name) ?? ''
  return /^\d{1,9}$/.test(value) ? value : null
}

/**
 * Как старый адрес может быть записан в «Прежнем адресе»: с доменом l-p.kz (https, http, www)
 * или без, у адресов-папок — со слешем в конце и без.
 * @param {string} key
 */
export function storedVariants(key) {
  const [path, query = ''] = key.split('?')
  const suffix = query ? `?${query}` : ''
  const bare = path.length > 1 ? path.replace(/\/+$/, '') : path
  const paths = path.endsWith('.php') || bare === '/' ? [path] : [bare, `${bare}/`]
  const hosts = ['', OLD_SITE, 'http://l-p.kz', 'https://www.l-p.kz', 'http://www.l-p.kz']
  return hosts.flatMap((host) => paths.map((p) => `${host}${p}${suffix}`))
}

/**
 * @param {string} key
 * @param {string} fallback
 * @param {Partial<Pick<LegacyAddress, 'records' | 'topicKeys'>>} [extra]
 * @returns {LegacyAddress}
 */
function address(key, fallback, extra = {}) {
  return { key, fallback, records: extra.records ?? [], topicKeys: extra.topicKeys ?? [] }
}

/**
 * Адрес с номером записи: /courses/detail.php?ID=480 → запись с этим «Прежним адресом».
 * @param {string} path
 * @param {string | null} id
 * @param {string} fallback
 */
function withId(path, id, fallback) {
  if (!id) return address(path, fallback)
  const key = `${path}?ID=${id}`
  return address(key, fallback, { records: storedVariants(key) })
}

/**
 * Простые правила: старый путь (в нижнем регистре, без слеша в конце) → общая страница.
 * Порядок важен: первое совпадение побеждает.
 * @type {[RegExp, string][]}
 */
const RULES = [
  [/^\/index\.php$/, '/'],
  [/^\/courses\/[^/]+\.php$/, '/courses'],
  [/^\/training\/teachers(\/.*)?$/, '/trainers'],
  [/^\/training\/reviews(\/.*)?$/, '/reviews'],
  [/^\/training(\/.*)?$/, '/courses'],
  [/^\/about\/news(\/.*)?$/, '/news'],
  [/^\/about\/essentials\.php$/, '/about/requisites'],
  [/^\/about\/(contacts|ask)\.php$/, '/contacts'],
  [/^\/about\/(job|manufacturer)(\/.*)?$/, '/about'],
  [/^\/about\/[^/]+\.php$/, '/about'],
  [/^\/oferta\.php$/, '/about/oferta'],
  [/^\/privacy-policy\.php$/, '/about/privacy-policy'],
  [/^\/payment\.php$/, '/about/payment'],
  [/^\/refund\.php$/, '/about/refund'],
  [/^\/partners\.php$/, '/about'],
  [/^\/prays-list\.php$/, '/courses'],
  [/^\/schedule\/.+$/, '/schedule'],
  [/^\/mmkz_about(\/.*)?$/, '/about'],
  [/^\/mmkz_education(\/.*)?$/, '/courses'],
  [/^\/mmkz_[^/]*(\/.*)?$/, '/'],
  [/^\/sitemap_[^/]*\.xml$/, '/sitemap.xml'],
  // /search — страница поиска нового сайта; старые /search/index.php и т. п. — на неё.
  [/^\/search\/.+$/, '/search'],
  [/^\/(bitrix|auth|personal|login|forum|users|cgi-bin)(\/.*)?$/, '/'],
  // Любая другая страница старого движка (map.php и т. п.) — на главную.
  [/^\/.*\.php$/, '/'],
]

/**
 * Разбор старого адреса l-p.kz. null — адрес не старый (страница нового сайта или неизвестный
 * адрес: такой открывается как обычно, неизвестный — «Страница не найдена»).
 * @param {string} pathname путь запроса (может быть закодирован)
 * @param {string} [search] строка параметров (?ID=…)
 * @returns {LegacyAddress | null}
 */
export function legacyAddress(pathname, search = '') {
  const path = cleanPath(pathname)
  const low = path.toLowerCase().replace(/(.)\/+$/, '$1')
  const query = queryOf(search)
  const special = coursesAddress(low, query) ?? recordAddress(low, query)
  if (special !== undefined) return special
  // Семинары и вебинары старого сайта — тема «Бесплатные курсы и семинары».
  if (/^\/(seminary|webinar)(\/.*)?$/.test(low))
    return address(low, '/courses', { topicKeys: [FREE_TOPIC_KEY] })
  // Запись с этим «Прежним адресом» (например, оферта) важнее правила: её адрес мог поменяться.
  for (const [pattern, target] of RULES)
    if (pattern.test(low)) return address(low, target, { records: storedVariants(low) })
  return null
}

/**
 * Адреса каталога: курс, заявка на курс, тема (th) и программа (pr). undefined — не каталог;
 * null — страница нового сайта /courses.
 * @param {string} low
 * @param {Map<string, string>} query
 * @returns {LegacyAddress | null | undefined}
 */
function coursesAddress(low, query) {
  if (low === '/courses/detail.php')
    return withId('/courses/detail.php', numberParam(query, 'id'), '/courses')
  // Заявка на курс старого сайта: ведём на страницу этого курса (там кнопка записи).
  if (low === '/courses/order.php') {
    const id = numberParam(query, 'cid')
    if (!id) return address('/courses/order.php', '/courses')
    return { ...withId('/courses/detail.php', id, '/courses'), key: `/courses/order.php?CID=${id}` }
  }
  // Тема (th) и программа (pr) каталога: /courses/index.php?th=37, /courses/?pr=174.
  if (low !== '/courses' && low !== '/courses/index.php') return undefined
  const th = numberParam(query, 'th')
  const pr = numberParam(query, 'pr')
  if (!th && !pr) return low === '/courses' ? null : address('/courses/index.php', '/courses')
  const parts = [th && `th=${th}`, pr && `pr=${pr}`].filter((part) => typeof part === 'string')
  const records = parts.flatMap((part) => storedVariants(`/courses/index.php?${part}`))
  return address(`/courses/index.php?${parts.join('&')}`, '/courses', { records })
}

/**
 * Тренер и новость старого сайта — по номеру. undefined — не они.
 * @param {string} low
 * @param {Map<string, string>} query
 * @returns {LegacyAddress | undefined}
 */
function recordAddress(low, query) {
  if (low === '/training/teachers/detail.php')
    return withId('/training/teachers/detail.php', numberParam(query, 'id'), '/trainers')
  const news = /^\/about\/news\/(\d{1,9})$/.exec(low)
  if (!news) return undefined
  const key = `/about/news/${news[1]}/`
  return address(key, '/news', { records: storedVariants(key) })
}

/**
 * Старый адрес из того, что вписали в админке («Перенаправления» → «Старый адрес»): с доменом
 * или без, со слешем или без. Возвращает ключ для поиска; не старый адрес — путь в нижнем регистре
 * без слеша в конце (так его ищет страница «не найдено», src/app/(site)/[...path]).
 * @param {string} value
 */
export function legacyKeyOf(value) {
  let text = String(value ?? '').trim()
  if (!text) return ''
  // «l-p.kz/about/…» без https — тоже адрес старого сайта.
  if (/^(www\.)?l-p\.kz([/?]|$)/i.test(text)) text = `https://${text}`
  let url
  try {
    url = new URL(text, OLD_SITE)
  } catch {
    return ''
  }
  const found = legacyAddress(url.pathname, url.search)
  if (found) return found.key
  const path = cleanPath(url.pathname).toLowerCase()
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

/**
 * Метки рекламы (utm_…) старой ссылки переносятся на новый адрес: аналитика не теряет источник.
 * @param {string} target адрес нового сайта (может быть с параметрами)
 * @param {string} [search] параметры старого адреса
 */
export function withUtm(target, search = '') {
  const params = new URLSearchParams(String(search || '').replace(/^\?/, ''))
  const utm = [...params].filter(([name]) => /^utm_[a-z]{1,20}$/i.test(name)).slice(0, 10)
  if (!utm.length || /^https?:/i.test(target)) return target
  const [path, query = ''] = target.split('?')
  const merged = new URLSearchParams(query)
  for (const [name, value] of utm) merged.set(name.toLowerCase(), value)
  return `${path}?${merged.toString()}`
}

/**
 * Куда можно вести перенаправление из админки: адрес этого сайта (/…) или полный адрес https.
 * @param {string} value
 */
export function isSafeTarget(value) {
  const text = String(value ?? '').trim()
  if (/^\/(?![/\\])/.test(text)) return true
  try {
    return new URL(text).protocol === 'https:'
  } catch {
    return false
  }
}

/**
 * Адреса из карты сайта (sitemap.xml или оглавления): содержимое всех тегов <loc>.
 * @param {string} xml
 */
export function sitemapLocs(xml) {
  return [...String(xml ?? '').matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map((m) =>
    m[1]
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'"),
  )
}
