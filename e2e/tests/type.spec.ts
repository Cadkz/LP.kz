import { COURSES, expect, test } from './stand'

/** Лестница кеглей (docs/DESIGN.md «Шрифт»): главный заголовок, название, заголовок блока. */
const SIZES = {
  '1440': { h1: 48, name: 38, h2: 30 },
  '390': { h1: 32, name: 28, h2: 22 },
}

test('одна роль — один размер на всех страницах', async ({ page }, info) => {
  const sizes = SIZES[info.project.name === '390' ? '390' : '1440']
  const size = (selector: string) =>
    page
      .locator(selector)
      .first()
      .evaluate((element) => Math.round(Number.parseFloat(getComputedStyle(element).fontSize)))
  const pages: [string, string, number][] = [
    ['/', '#corporate', sizes.h1],
    ['/courses', 'main section h2', sizes.h1],
    ['/companies', '#company-benefits', sizes.h1],
    ['/about', '#about-trainers', sizes.h1],
    ['/schedule', '#part-open', sizes.h1],
    [`/courses/${COURSES.autocad.slug}`, '#program-title', sizes.name],
  ]
  for (const [url, heading, h1] of pages) {
    await page.goto(url)
    expect(await size('main h1'), url).toBe(h1)
    expect(await size(heading), url).toBe(sizes.h2)
  }
})

test('предлог и инициалы не отрываются от своего слова', async ({ page }) => {
  await page.goto('/companies')
  const text = await page.locator('main').evaluate((element) => element.textContent ?? '')
  expect(text).toContain('им.\u00a0С.\u00a0Сейфуллина')
  expect(text).toContain('от\u00a05\u00a0человек')
})
