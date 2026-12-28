// @ts-check
/**
 * Разбор страниц старого l-p.kz (1С-Битрикс, UTF-8) для переноса на новый сайт (этап 1):
 * темы и программы из меню каталога, курсы в списках тем и программ, тренеры с резюме, новости,
 * «О центре», оферта, реквизиты. Разметку сверяли по живым страницам 03.12.2026 (HANDOFF,
 * «разведка к этапам 1–2»). Описание курса — src/domain/lpCoursePage.mjs. Чистые функции без сети.
 */
import {
  decodeEntities,
  divInner,
  excerptFrom,
  htmlToMarkup,
  OLD_SITE,
  parseDate,
} from './legacyPages.mjs'

const plain = (/** @type {string} */ html) =>
  decodeEntities(String(html ?? '').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()

/** Полный адрес картинки или ссылки старого сайта. */
export function absolute(/** @type {string} */ src) {
  const value = String(src ?? '').trim()
  if (!value) return ''
  try {
    return encodeURI(decodeURI(new URL(value, OLD_SITE).toString()))
  } catch {
    return ''
  }
}

/**
 * Темы и программы из меню каталога (есть на каждой странице): ссылки /courses/index.php?th=…
 * и ?pr=…. Порядок — как в меню.
 * @param {string} html
 */
export function catalogMenu(html) {
  /** @type {(kind: 'th' | 'pr') => { id: string, title: string }[]} */
  const links = (kind) => {
    const seen = new Set()
    /** @type {{ id: string, title: string }[]} */
    const found = []
    const pattern = new RegExp(
      `<a\\b[^>]*href="/courses/index\\.php\\?${kind}=(\\d+)"[^>]*>([\\s\\S]*?)</a>`,
      'gi',
    )
    for (const match of html.matchAll(pattern)) {
      const id = match[1] ?? ''
      const title = plain(match[2] ?? '')
      if (!id || !title || seen.has(id)) continue
      seen.add(id)
      found.push({ id, title })
    }
    return found
  }
  return { topics: links('th'), software: links('pr') }
}

/**
 * Курсы из списка темы или программы: номер, название, анонс, длительность.
 * @param {string} html
 * @returns {{ id: string, title: string, summary: string, duration: string }[]}
 */
export function catalogCourses(html) {
  const items = html.split(/<div\b[^>]*class="course_item"/i).slice(1)
  return items.flatMap((item) => {
    const link = /<a\b[^>]*href="\/courses\/detail\.php\?ID=(\d+)"[^>]*>([\s\S]*?)<\/a>/i.exec(item)
    if (!link?.[1]) return []
    const announce = /<div\b[^>]*class="anounce_text"[^>]*>([\s\S]*?)<\/div>/i.exec(item)?.[1]
    const duration = /<p\b[^>]*class="duration"[^>]*>([\s\S]*?)<\/p>/i.exec(item)?.[1]
    return [
      {
        id: link[1],
        title: plain(link[2] ?? ''),
        summary: plain(announce ?? '').slice(0, 400),
        duration: plain(duration ?? '').replace(/^Длительность:\s*/i, ''),
      },
    ]
  })
}

/**
 * Тренеры из списка /training/teachers/: номер, имя, фото.
 * @param {string} html
 * @returns {{ id: string, name: string, photo: string }[]}
 */
export function teacherList(html) {
  const items = html.split(/<li\b[^>]*class="news-item"/i).slice(1)
  const seen = new Set()
  return items.flatMap((item) => {
    const body = item.split(/<\/li>/i)[0] ?? ''
    const id = /\/training\/teachers\/detail\.php\?ID=(\d+)/i.exec(body)?.[1]
    if (!id || seen.has(id)) return []
    seen.add(id)
    const photo = /<img\b[^>]*src="([^"]+)"/i.exec(body)?.[1] ?? ''
    const name = plain(/<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(body)?.[1] ?? '')
    return name ? [{ id, name, photo: absolute(photo) }] : []
  })
}

/** Содержимое тега section с классом className до его закрывающего тега. */
function sectionInner(/** @type {string} */ html, /** @type {string} */ className) {
  const open = new RegExp(`<section\\b[^>]*class="[^"]*\\b${className}\\b[^"]*"[^>]*>`, 'i').exec(
    html,
  )
  if (!open) return null
  const start = open.index + open[0].length
  const end = html.indexOf('</section>', start)
  return html.slice(start, end < 0 ? undefined : end)
}

/**
 * Страница тренера: имя, должность, фото, курсы (номера l-p.kz), квалификация, резюме разметкой.
 * null — не страница тренера.
 * @param {string} html
 */
export function teacherPage(html) {
  const text = sectionInner(html, 'detail_teacher_img_text')
  if (text == null) return null
  const photo = /<img\b[^>]*src="([^"]+)"/i.exec(sectionInner(html, 'detail_teacher_img') ?? '')
  const name = plain(/<h4\b[^>]*>([\s\S]*?)<\/h4>/i.exec(text)?.[1] ?? '')
  if (!name) return null
  let rest = text.replace(/<h4\b[^>]*>[\s\S]*?<\/h4>/i, '')
  const position = plain(/<h6\b[^>]*>([\s\S]*?)<\/h6>/i.exec(rest)?.[1] ?? '')
  rest = rest.replace(/<h6\b[^>]*>[\s\S]*?<\/h6>/i, '')
  // Первый список — курсы тренера ссылками на detail.php?ID=….
  const list = /<ul\b[^>]*>([\s\S]*?)<\/ul>/i.exec(rest)
  const courses =
    list && /\/courses\/detail\.php/i.test(list[1] ?? '')
      ? [...(list[1] ?? '').matchAll(/\/courses\/detail\.php\?ID=(\d+)/gi)].map((m) => m[1] ?? '')
      : []
  if (courses.length && list) rest = rest.replace(list[0], '')
  // «Квалификация» — текст после подписи до первого заголовка или списка.
  let qualification = ''
  const label = /<h6\b[^>]*>\s*Квалификация\s*<\/h6>/i.exec(rest)
  if (label) {
    const after = rest.slice(label.index + label[0].length)
    const stop = after.search(/<(h[1-6]|ul|ol|table|div)\b/i)
    qualification = plain(stop < 0 ? after : after.slice(0, stop))
    rest = rest.slice(0, label.index) + (stop < 0 ? '' : after.slice(stop))
  }
  const { body, images } = htmlToMarkup(rest)
  return {
    name,
    position,
    photo: photo?.[1] ? absolute(photo[1]) : '',
    courses: [...new Set(courses)],
    qualification,
    resume: body,
    images,
  }
}

/**
 * Сколько страниц у списка Битрикса (ссылки «?PAGEN_1=N»): тренеры, курсы программы, новости.
 * @param {string} html
 */
export function pageCount(html) {
  const pages = [...html.matchAll(/PAGEN_\s*1\s*=\s*(\d+)/g)].map((m) => Number(m[1]))
  return Math.min(30, Math.max(1, ...pages))
}

/**
 * Список новостей: номер, дата, название, обложка; и сколько всего страниц списка.
 * @param {string} html
 */
export function newsList(html) {
  const items = html.split(/<div\b[^>]*class="news_item"/i).slice(1)
  const news = items.flatMap((item) => {
    const link = /<a\b[^>]*href="\/about\/news\/(\d+)\/"[^>]*>([\s\S]*?)<\/a>/i.exec(item)
    if (!link?.[1]) return []
    const date = /class="preview_date"[^>]*>([\s\S]*?)<\/div>/i.exec(item)?.[1] ?? ''
    const cover = /<div\b[^>]*class="anounce_text"[^>]*>[\s\S]*?<img\b[^>]*src="([^"]+)"/i.exec(
      item,
    )?.[1]
    return [
      {
        id: link[1],
        title: plain(link[2] ?? ''),
        publishedAt: parseDate(plain(date)),
        cover: cover ? absolute(cover) : '',
      },
    ]
  })
  return { news, pages: pageCount(html) }
}

/**
 * Страница новости: название, дата, текст разметкой, анонс. null — нет текста новости.
 * @param {string} html
 */
export function newsPage(html) {
  const content = divInner(html, 'detail_text')
  if (content == null) return null
  // Первый h1 страницы — логотип в шапке («Учебный центр "Лайн-Практик"»): берём последний h1
  // перед текстом новости.
  const before = html.slice(0, html.search(/<div\b[^>]*class="detail_text"/i))
  const headings = [...before.matchAll(/<h1\b(?![^>]*class="logo")[^>]*>([\s\S]*?)<\/h1>/gi)]
  const title = plain(headings.at(-1)?.[1] ?? '')
  const date = /<p\b[^>]*class="date"[^>]*>([\s\S]*?)<\/p>/i.exec(html)?.[1] ?? ''
  const { body, images } = htmlToMarkup(content)
  if (!title || !body) return null
  return { title, publishedAt: parseDate(plain(date)), body, images, excerpt: excerptFrom(body) }
}

/**
 * Текстовая страница («О центре», оферта, реквизиты): всё между хлебными крошками и подвалом,
 * без шапки раздела, стилей и заголовка h1. null — текста нет.
 * @param {string} html
 */
export function infoPage(html) {
  const start = html.search(/<div\b[^>]*id="content"/i)
  if (start < 0) return null
  let content = html.slice(html.indexOf('>', start) + 1)
  const stops = ['<!--noindex-->', 'class="footer_content"', 'class="social_share"']
    .map((mark) => content.indexOf(mark))
    .filter((index) => index >= 0)
  if (stops.length) content = content.slice(0, Math.min(...stops))
  content = content
    .replace(/<style\b[\s\S]*?<\/style>/gi, '')
    .replace(/<script\b[\s\S]*?<\/script>/gi, '')
    .replace(/<div\b[^>]*class="breadcrumb"[\s\S]*?<\/ul>\s*<\/div>/i, '')
    .replace(/<section\b[^>]*class="section_header[\s\S]*?<\/section>/i, '')
  const title = plain(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(content)?.[1] ?? '')
  content = content.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, '')
  const { body, images } = htmlToMarkup(content)
  return body ? { title, body, images } : null
}

/**
 * Страницы «О центре» и реквизиты: адрес на старом сайте → код страницы на новом. Оферты здесь нет с
 * 28.12.2026: на новом сайте свой текст, повторный перенос вернул бы договор 2021 года.
 */
export const INFO_PAGES = [
  { slug: 'about', path: '/about/', title: 'О центре' },
  { slug: 'requisites', path: '/about/essentials.php', title: 'Реквизиты' },
]

/** Список всех отзывов старого сайта одной страницей (ссылка «Все» под списком). */
export const REVIEWS_PATH = '/training/reviews/?SHOWALL_1=1'

/**
 * Отзывы со страницы /training/reviews/: номер, номер курса старого сайта (может не быть),
 * автор («Фамилия И.О., Должность» → имя и должность), организация, текст. Отзывы без текста
 * (в старых записях бывает только имя) пропускаются. Разметка сверена 04.12.2026: текст в списке
 * полный, такой же, как на странице отзыва.
 * @param {string} html
 */
export function reviewList(html) {
  const items = html.split(/<li\b[^>]*class="news-item"/i).slice(1)
  return items.flatMap((item) => {
    const id = /^[^>]*id="bx_\d+_(\d+)"/.exec(item)?.[1]
    const paragraphs = [...item.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi)]
    const byClass = (/** @type {string} */ name) =>
      plain(paragraphs.find((p) => p[1]?.includes(`"${name}"`))?.[2] ?? '')
    const text = plain(paragraphs.find((p) => !/class=/.test(p[1] ?? ''))?.[2] ?? '')
    if (!id || text.length < 20) return []
    const author = byClass('autor_name')
    const comma = author.indexOf(',')
    return [
      {
        id,
        courseId: /href="\/courses\/detail\.php\?ID=(\d+)"/i.exec(item)?.[1] ?? null,
        name: (comma > 0 ? author.slice(0, comma) : author).trim(),
        position: comma > 0 ? author.slice(comma + 1).trim() : '',
        company: byClass('autor_post'),
        text,
      },
    ]
  })
}
