import { expect, noSideScroll, open, test } from './stand'

/** Фирменная графика «Линия практики» (30.12.2026): один рисунок на обе темы, раскладку не ломает. */

const LINE = { light: 'rgb(71, 60, 60)', dark: 'rgb(236, 229, 219)' }
const ACCENT = { light: 'rgb(198, 47, 50)', dark: 'rgb(242, 122, 114)' }

test('«Кем вы работаете?»: у каждой плитки пиктограмма, цвета меняются с темой', async ({
  page,
}, info) => {
  await open(page, '/')
  const tiles = page
    .locator('section', { has: page.getByRole('heading', { name: 'Кем вы работаете?' }) })
    .locator('li')
  const signs = tiles.locator('svg[viewBox="0 0 64 64"]')
  expect(await signs.count()).toBe(await tiles.count())
  const size = (await signs.first().boundingBox())?.width
  expect(size).toBe(info.project.name === '390' ? 40 : 52)

  const colors = () =>
    signs.first().evaluate((svg) => {
      const red = svg.querySelector('[class*="tint"]')
      return [getComputedStyle(svg).stroke, red ? getComputedStyle(red).stroke : '']
    })
  for (const theme of ['light', 'dark'] as const) {
    await page.evaluate((name) => {
      document.documentElement.dataset.siteTheme = name
    }, theme)
    await expect.poll(colors).toEqual([LINE[theme], ACCENT[theme]])
  }
  await noSideScroll(page)
})

test('иллюстрации скрыты от скринридера и не раздвигают страницу', async ({ page }) => {
  for (const path of ['/companies', '/certification', '/about', '/courses/stend-autocad']) {
    await open(page, path)
    const scenes = page.locator('main svg[class*="scene"]')
    expect(await scenes.count(), path).toBeGreaterThan(0)
    expect(await page.locator('main svg[class*="scene"]:not([aria-hidden="true"])').count()).toBe(0)
    await noSideScroll(page)
  }
})

test('каталог по профессии: тот же знак над заголовком', async ({ page }) => {
  await open(page, '/courses?who=konstruktor')
  await expect(page.locator('header:has(h1) svg[viewBox="0 0 64 64"]')).toBeVisible()
})
