import type { CollectionSlug, Payload, Where } from 'payload'
import { type LegacyAddress, legacyKeyOf, withUtm } from '@/domain/legacyRoutes.mjs'

/**
 * Куда ведёт старый адрес и как это найдено: manual — «Перенаправления» в админке, record —
 * запись с этим «Прежним адресом» (курс, тренер, новость, страница, тема), rule — общая страница.
 */
export type LegacyResolution = { target: string; how: 'manual' | 'record' | 'rule' }

const published: Where = { status: { equals: 'published' } }

/** Перенаправление, заведённое вручную в админке. */
export async function manualRedirect(payload: Payload, key: string) {
  if (!key) return null
  const { docs } = await payload.find({
    collection: 'redirects',
    where: { from: { equals: key } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0]?.to ?? null
}

/** Первая опубликованная запись коллекции с одним из прежних адресов. */
async function findByLegacy(payload: Payload, collection: CollectionSlug, records: string[]) {
  const { docs } = await payload.find({
    collection,
    where: { and: [published, { legacyUrl: { in: records } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { slug: true },
  })
  const doc = docs[0]
  return doc && 'slug' in doc && typeof doc.slug === 'string' && doc.slug ? doc.slug : null
}

/** Адрес текстовой страницы: «О центре» — /about, остальные — /about/<код>. */
const pagePath = (slug: string) =>
  slug === 'about' || slug === 'certification' ? `/${slug}` : `/about/${slug}`

/** Фильтр каталога по теме и программе старого адреса (?th= и ?pr=). */
async function catalogFilter(payload: Payload, records: string[], topicKeys: string[]) {
  const or: Where[] = []
  if (records.length) or.push({ legacyUrl: { in: records } })
  if (topicKeys.length) or.push({ legacyKey: { in: topicKeys } })
  if (!or.length) return null
  const where: Where = { and: [published, { or }] }
  const find = (collection: 'course-topics' | 'software') =>
    payload.find({ collection, where, limit: 1, depth: 0, overrideAccess: true })
  const [topics, software] = await Promise.all([find('course-topics'), find('software')])
  const params = new URLSearchParams()
  const topic = topics.docs[0]?.slug
  const program = software.docs[0]?.slug
  if (topic) params.set('topic', topic)
  if (program) params.set('software', program)
  return params.size ? `/courses?${params.toString()}` : null
}

/** Запись нового сайта с этим «Прежним адресом»: курс, тренер, новость, страница, тема или программа. */
async function recordTarget(payload: Payload, address: LegacyAddress) {
  const { records, topicKeys } = address
  if (records.length) {
    const [course, trainer, news, page] = await Promise.all([
      findByLegacy(payload, 'courses', records),
      findByLegacy(payload, 'trainers', records),
      findByLegacy(payload, 'publications', records),
      findByLegacy(payload, 'pages', records),
    ])
    if (course) return `/courses/${course}`
    if (trainer) return `/trainers/${trainer}`
    if (news) return `/news/${news}`
    if (page) return pagePath(page)
  }
  return catalogFilter(payload, records, topicKeys)
}

/**
 * Что делать со старым адресом. Порядок: ручное перенаправление из админки → запись с этим
 * «Прежним адресом» → общая страница по правилам (src/domain/legacyRoutes.mjs). Метки utm
 * старой ссылки сохраняются.
 */
export async function resolveLegacy(
  payload: Payload,
  address: LegacyAddress,
  search = '',
): Promise<LegacyResolution> {
  const manual = await manualRedirect(payload, address.key)
  if (manual) return { target: withUtm(manual, search), how: 'manual' }
  const record = await recordTarget(payload, address)
  if (record) return { target: withUtm(record, search), how: 'record' }
  return { target: withUtm(address.fallback, search), how: 'rule' }
}

/** Ручное перенаправление для адреса, который не похож на старый (страница «не найдено»). */
export async function manualRedirectFor(payload: Payload, pathname: string) {
  return manualRedirect(payload, legacyKeyOf(pathname))
}
