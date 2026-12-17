import type { Metadata } from 'next'
import { pageTitle } from '@/domain/seoTitle.mjs'
import { type Block, parseBody, parseInline } from './richText'

/** Название сайта во вкладке и в карточке ссылки. */
export const SITE_NAME = 'Учебный центр «Лайн-Практик»'

/** Поля «Для поисковиков» из CMS. */
type Seo = { title?: string | null; description?: string | null } | null | undefined

/** Рабочий режим: всё, кроме тестовой копии (APP_MODE=demo), где поисковикам закрыто всё. */
export const isProduction = () => process.env.APP_MODE !== 'demo'

/** Адрес сайта для канонических ссылок: SITE_URL, на Vercel — его адрес, иначе https://l-p.kz. */
export function siteUrl() {
  const fromEnv = process.env.SITE_URL?.trim()
  if (fromEnv) return fromEnv.replace(/\/+$/, '')
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (vercel) return `https://${vercel}`
  return 'https://l-p.kz'
}

/** Описание для поиска: одна строка без разметки, не длиннее 160 знаков, по границе слова. */
export function shortDescription(text: string | null | undefined): string | undefined {
  const plain = String(text ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  if (!plain) return undefined
  if (plain.length <= 160) return plain
  const cut = plain.slice(0, 159)
  return `${cut.slice(0, cut.lastIndexOf(' ') > 100 ? cut.lastIndexOf(' ') : 159)}…`
}

/** Тексты блока, которые годятся для описания: абзацы, примечания, пункты списков. */
function blockTexts(block: Block): string[] {
  if (block.type === 'paragraph' || block.type === 'note') return [block.text]
  if (block.type === 'list' || block.type === 'steps') return block.items
  return []
}

/** Строка без разметки ссылок и выделения, с точкой в конце. */
function sentence(text: string) {
  const plain = parseInline(text)
    .map((piece) => piece.text)
    .join('')
    .trim()
  if (!plain) return ''
  return /[.!?:;…]$/.test(plain) ? plain : `${plain}.`
}

/**
 * Начало текста записи (описание курса, новость, страница) одной строкой: первые абзацы и пункты
 * списков без разметки. Для description, когда анонс не заполнен.
 */
export function bodyIntro(body: string | null | undefined, budget = 320): string | undefined {
  const parts: string[] = []
  for (const block of parseBody(body)) {
    parts.push(...blockTexts(block).map(sentence).filter(Boolean))
    if (parts.join(' ').length >= budget) break
  }
  return shortDescription(parts.join(' '))
}

/** Первое непустое описание из вариантов (поле «Для поисковиков», анонс, начало текста). */
export function firstText(...values: (string | null | undefined)[]): string | undefined {
  return values.find((value) => typeof value === 'string' && value.trim())?.trim()
}

/** Картинка ссылки в мессенджерах и соцсетях по умолчанию (scripts/og-images.mjs). */
export const SHARE_IMAGE = '/images/og/default.jpg'

/** Обложка курса → та же картинка для ссылки: /images/covers/8.webp → /images/og/8.jpg. */
export const shareImage = (cover: string) =>
  /^\/images\/covers\/.+\.webp$/.test(cover)
    ? cover.replace('/covers/', '/og/').replace(/\.webp$/, '.jpg')
    : SHARE_IMAGE

/** Описание из CMS короче — почти всегда обрывок со старого сайта («40 ак.часов.»): берём своё. */
const MIN_OWN_DESCRIPTION = 50

/** Метаданные страницы: «Для поисковиков» из CMS, если заполнены, иначе название и анонс. */
export function pageMetadata({
  seo,
  title,
  fullTitle,
  description,
  path,
  image = SHARE_IMAGE,
}: {
  seo?: Seo
  title: string
  /** Готовый заголовок вместо «название — учебный центр» (у курсов свой, src/domain/seoTitle.mjs). */
  fullTitle?: string
  description?: string | null
  path: string
  image?: string
}): Metadata {
  const finalTitle = seo?.title?.trim() || fullTitle || pageTitle(title)
  const own = seo?.description?.trim() ?? ''
  const finalDescription = shortDescription(
    own.length >= MIN_OWN_DESCRIPTION || !description ? own || description : description,
  )
  return {
    title: { absolute: finalTitle },
    description: finalDescription,
    alternates: { canonical: path },
    openGraph: {
      title: finalTitle,
      description: finalDescription,
      url: path,
      siteName: SITE_NAME,
      locale: 'ru_RU',
      type: 'website',
      images: [image],
    },
    // Большая картинка над ссылкой, а не маленький квадрат сбоку.
    twitter: { card: 'summary_large_image' },
  }
}

/** «Каталог → курс» для поисковиков (schema.org BreadcrumbList): путь вместо адреса в выдаче. */
export function breadcrumbsJsonLd(items: { name: string; path: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Главная', path: '/' }, ...items].map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: `${siteUrl()}${item.path}`,
    })),
  }
}

/** Адрес картинки целиком: картинки сайта — от адреса сайта, чужие — как есть. */
export const absoluteUrl = (url: string) => new URL(url, siteUrl()).toString()
