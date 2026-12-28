import { COURSES, expect, noSideScroll, open, test } from './stand'

const PAGES = [
  '/',
  '/courses',
  '/schedule',
  `/courses/${COURSES.autocad.slug}`,
  `/courses/${COURSES.reserve.slug}`,
  `/courses/${COURSES.noDate.slug}`,
  '/trainers',
  '/reviews',
  '/news',
  '/about',
  '/about/oferta',
  '/about/refund',
  '/about/privacy-policy',
  '/contacts',
  '/certification',
  '/cart',
  '/request?kind=question',
  '/companies',
  '/search?q=Revit',
  '/cabinet',
]

for (const path of PAGES)
  test(`страница открывается без ошибок: ${path}`, async ({ page }) => {
    await open(page, path)
    // До конца страницы: картинки и блоки ниже первого экрана тоже загрузились.
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 600) {
        window.scrollTo(0, y)
        await new Promise((resolve) => setTimeout(resolve, 60))
      }
    })
    const broken = await page.evaluate(() =>
      [...document.images]
        .filter((image) => image.complete && image.currentSrc && !image.naturalWidth)
        .map((image) => image.currentSrc),
    )
    expect(broken).toEqual([])
    await noSideScroll(page)
  })

test('несуществующая страница — 404 с выходом на сайт', async ({ page }) => {
  const response = await page.goto('/courses/takogo-kursa-net')
  expect(response?.status()).toBe(404)
  await expect(page.locator('main a[href="/courses"]').first()).toBeVisible()
})

test('каталог → страница курса: цена, даты, программа', async ({ page }) => {
  await open(page, '/courses')
  await page.locator(`main a[href="/courses/${COURSES.autocad.slug}"]`).first().click()
  await expect(page).toHaveURL(new RegExp(`/courses/${COURSES.autocad.slug}$`))
  await expect(page.locator('h1')).toContainText('AutoCAD')
  await expect(page.locator('main')).toContainText('₸')
  await expect(page.locator('main')).toContainText('Примеров')
  await expect(page.locator('main')).toContainText('День 1')
})

test('поиск находит курс', async ({ page }) => {
  await open(page, '/search?q=резерв стенда')
  await expect(
    page.locator(`main a[href="/courses/${COURSES.reserve.slug}"]`).first(),
  ).toBeVisible()
})
