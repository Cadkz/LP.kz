import { COURSES, expect, SITE_URL, test } from './stand'

type Ld = Record<string, unknown> & { '@type': string }

const ldOf = (html: string): Ld[] =>
  [...html.matchAll(/<script\stype="application\/ld\+json">(.*?)<\/script>/gs)].map((found) =>
    JSON.parse(found[1] ?? ''),
  )

const tag = (html: string, pattern: RegExp) => pattern.exec(html)?.[1] ?? ''

test.beforeEach(({ browserName: _ }, info) => {
  test.skip(info.project.name !== '1440', 'разметка от ширины экрана не зависит')
})

/** Карта сайта: каждая страница открывается, у каждой свой заголовок, описание и адрес. */
test('карта сайта: страницы, заголовки, описания, внутренние ссылки', async ({ request }) => {
  test.setTimeout(180_000)
  const list = async (path: string) =>
    [...(await (await request.get(path)).text()).matchAll(/<loc>([^<]+)/g)].map((found) =>
      (found[1] ?? '').replaceAll('&amp;', '&'),
    )
  const pages = (await Promise.all((await list('/sitemap.xml')).map(list))).flat()
  expect(pages.length).toBeGreaterThan(40)
  const titles = new Map<string, string>()
  const links = new Set<string>()
  const problems: string[] = []
  for (const url of pages) {
    const reply = await request.get(url)
    const html = await reply.text()
    const title = tag(html, /<title>([^<]*)/)
    const description = tag(html, /<meta\sname="description"\scontent="([^"]*)/)
    if (reply.status() !== 200) problems.push(`${reply.status()} ${url}`)
    if (titles.has(title)) problems.push(`одинаковый заголовок: ${url} и ${titles.get(title)}`)
    titles.set(title, url)
    if (description.length < 25 || description.length > 170)
      problems.push(`описание ${description.length} знаков: ${url}`)
    if (
      tag(html, /<link\srel="canonical"\shref="([^"]*)/).replace(/\/$/, '') !==
      url.replace(/\/$/, '')
    )
      problems.push(`канонический адрес не совпал: ${url}`)
    if (!/<meta\sproperty="og:image"\scontent="http/.test(html))
      problems.push(`нет картинки: ${url}`)
    for (const found of html.matchAll(/<a\s[^>]*href="(\/[^"#]*)/g))
      links.add((found[1] ?? '').replaceAll('&amp;', '&'))
  }
  for (const path of links) {
    const status = (await request.get(path)).status()
    if (status >= 400) problems.push(`битая ссылка ${status}: ${path}`)
  }
  expect(problems).toEqual([])
})

test('курс: заголовок, разметка курса с датами и ценой, путь, картинка для мессенджеров', async ({
  request,
}) => {
  const html = await (await request.get(`/courses/${COURSES.autocad.slug}`)).text()
  expect(tag(html, /<title>([^<]*)/)).toBe('AutoCAD. Курс стенда — Лайн-Практик')
  const data = ldOf(html)
  const course = data.find((item) => item['@type'] === 'Course')
  const [first] = (course?.hasCourseInstance ?? []) as Ld[]
  expect(first?.startDate).toMatch(/^\d{4}-\d\d-\d\d$/)
  expect(first?.courseMode).toBe('Onsite')
  // Цена в разметке — та же, что на странице.
  const offers = first?.offers as { price: number } | undefined
  expect(offers?.price).toBeGreaterThan(0)
  expect(html.replace(/\s|&nbsp;/g, '')).toContain(`${offers?.price}₸`)
  const crumbs = data.find((item) => item['@type'] === 'BreadcrumbList')
  expect(crumbs?.itemListElement).toHaveLength(3)
  const picture = await request.get(tag(html, /<meta\sproperty="og:image"\scontent="([^"]*)/))
  expect(picture.headers()['content-type']).toBe('image/jpeg')
})

test('тестовая копия закрыта от поисковиков', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /')
  const reply = await request.get('/')
  expect(reply.headers()['x-robots-tag']).toContain('noindex')
  expect(reply.url().startsWith(SITE_URL)).toBe(true)
})
