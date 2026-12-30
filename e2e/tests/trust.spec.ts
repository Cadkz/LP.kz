import type { Page } from '@playwright/test'
import { COURSES, expect, open, test } from './stand'

// UX-аудит 25.12.2026, пачка 4: доверие.

test('число отзывов — у заголовка главной и на странице курса', async ({ page }) => {
  await open(page, '/')
  await page
    .locator('main')
    .getByRole('link', { name: /^\d+\sотзыв\S*\sслушателей$/ })
    .click()
  await expect(page).toHaveURL(/\/reviews$/)
  await open(page, `/courses/${COURSES.autocad.slug}`)
  await expect(
    page.getByRole('list', { name: 'Коротко о курсе' }).getByRole('link', { name: /^\d+\sотзыв/ }),
  ).toBeVisible()
})

test('главная: в популярных только открытая запись, первый тренер — с ближайшей группой', async ({
  page,
}) => {
  await open(page, '/')
  const popular = page.locator('section', {
    has: page.getByRole('heading', { name: 'Популярные курсы' }),
  })
  if (await popular.count()) await expect(popular).not.toContainText(/Резерв|резерв/)
  const trainers = page.locator('section', {
    has: page.getByRole('heading', { name: 'Учитесь у практиков' }),
  })
  await expect(trainers.locator('li').first()).toContainText('Группа ')
})

test('короткое меню в закреплённой шапке', async ({ page }, info) => {
  await open(page, '/courses')
  const short = page.getByRole('navigation', { name: 'Главные разделы' })
  await expect(short).toBeHidden()
  await page.mouse.wheel(0, 900)
  if (info.project.name === '390') {
    await expect(short).toBeHidden()
    return
  }
  await expect(short.getByRole('link')).toHaveText(['Курсы', 'Расписание', 'Компаниям'])
  await short.getByRole('link', { name: 'Компаниям' }).click()
  await expect(page).toHaveURL(/\/companies$/)
})

test('шапка с коротким меню помещается на 960 и 1200', async ({ page }, info) => {
  test.skip(info.project.name !== '1440', 'ширина задаётся в самой проверке')
  for (const width of [960, 1024, 1200]) {
    await page.setViewportSize({ width, height: 800 })
    await open(page, '/courses')
    await page.mouse.wheel(0, 900)
    await expect(page.getByRole('navigation', { name: 'Главные разделы' })).toBeVisible()
    await open(page, '/courses')
  }
})

test('компаниям: довод о лицензиях, цена места и заявка внизу страницы', async ({
  page,
  person,
}) => {
  // Прежний адрес формы ведёт на новую страницу.
  await page.goto('/request?kind=corporate')
  await expect(page).toHaveURL(/\/companies#request$/)
  await open(page, '/companies')
  await expect(page.locator('main')).toContainText('только на время обучения')
  await expect(page.locator('main')).toContainText(/от\s[\d\s]+₸\sза\sчеловека/)
  await page.getByRole('link', { name: 'Оставить заявку' }).click()
  await expect(page.locator('#request')).toBeInViewport()
  await page.locator('#name').fill(person.name)
  await page.locator('#phone').fill(person.phone)
  await page.locator('#company').fill('ТОО «Выдуманная компания»')
  await page.locator('input[name="consent"]').check()
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Отправить заявку' }).click()
  await expect(page.locator('#request')).toContainText(/Заявка\sпринята[\s\S]*Номер\sзаявки:\s/)
})

test('сертификация: кнопка о цене экзамена на первом экране, вопрос уже написан', async ({
  page,
  person,
}) => {
  await open(page, '/certification')
  const price = page.getByRole('link', { name: 'Узнать цену экзамена' }).first()
  await expect(price).toBeInViewport()
  await price.click()
  await expect(page.locator('h1')).toHaveText('Цена экзамена Autodesk')
  await expect(page.locator('#comment')).toHaveValue(/Сколько\sстоит\sэкзамен/)
  await page.locator('#name').fill(person.name)
  await page.locator('#phone').fill(person.phone)
  await page.locator('input[name="consent"]').check()
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Отправить вопрос' }).click()
  await expect(page.locator('main')).toContainText(/Заявка\sпринята[\s\S]*Номер\sзаявки:\s/)
})

/** Ссылки-строки, по которым труднее попасть пальцем: зона нажатия ниже 40 px. Ссылки в тексте — не в счёт. */
const smallLinks = (page: Page) =>
  page.evaluate(() => {
    const small: string[] = []
    for (const link of document.querySelectorAll<HTMLElement>('main a[href], header a[href]')) {
      if (!link.checkVisibility({ visibilityProperty: true })) continue
      if (link.closest('dialog, [popover]') || link.closest('[data-inline]')) continue
      const text = link.parentElement?.textContent?.trim() ?? ''
      if (link.parentElement?.matches('p, li, td') && text.length > link.innerText.length + 40)
        continue
      link.scrollIntoView({ block: 'center', behavior: 'instant' })
      const box = link.getBoundingClientRect()
      if (!box.height || box.height >= 40) continue
      const after = getComputedStyle(link, '::after')
      if (after.content !== 'none' && Number.parseFloat(after.height) >= 40) continue
      small.push(`${Math.round(box.height)} px: ${link.innerText.trim()}`)
    }
    return small
  })

test('телефон: по ссылкам легко попасть пальцем', async ({ page }, info) => {
  test.skip(info.project.name !== '390', 'только для телефона')
  for (const path of [
    '/',
    '/courses',
    `/courses/${COURSES.autocad.slug}`,
    `/courses/${COURSES.noDate.slug}`,
    '/schedule',
    '/trainers',
    '/reviews',
    '/news',
    '/contacts',
    '/companies',
    '/search?q=Revit',
  ]) {
    await open(page, path)
    expect(await smallLinks(page), path).toEqual([])
  }
})

test('время, формат и число занятий — 16 px', async ({ page }) => {
  await open(page, '/schedule')
  const facts = page.locator('main li[id^="g-"] p', { hasText: 'онлайн' }).first()
  await expect(facts).toHaveCSS('font-size', '16px')
  await open(page, `/courses/${COURSES.revit.slug}`)
  await expect(page.locator('#course-buy li', { hasText: '18:30' })).toHaveCSS('font-size', '16px')
})

test('шапка: «Новости» в меню, разделы и телефоны не налезают друг на друга', async ({
  page,
}, info) => {
  test.skip(info.project.name !== '1440', 'ширина задаётся в самой проверке')
  await open(page, '/')
  const nav = page.getByRole('navigation', { name: 'Разделы сайта' })
  await expect(nav.getByRole('link', { name: 'Новости' })).toHaveAttribute('href', '/news')
  const phones = page.getByRole('region', { name: 'Адрес и телефоны' }).getByRole('link')
  for (const width of [960, 1024, 1079, 1080, 1185, 1199, 1200, 1280, 1329, 1330, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    const last = await nav.getByRole('link').last().boundingBox()
    const first = await phones.filter({ visible: true }).first().boundingBox()
    const end = await phones.filter({ visible: true }).last().boundingBox()
    expect(first?.x ?? 0, `${width}`).toBeGreaterThan((last?.x ?? 0) + (last?.width ?? 0))
    expect((end?.x ?? 0) + (end?.width ?? 0), `${width}`).toBeLessThanOrEqual(width - 32)
  }
})

test('новости: первая — невысокой полосой, следующие видны на первом экране', async ({ page }) => {
  await open(page, '/news')
  const cards = page.locator('main a[href^="/news/"]')
  const lead = await cards.first().boundingBox()
  const next = await cards.nth(1).boundingBox()
  const cover = await cards.first().locator('img').boundingBox()
  const title = await cards.first().getByRole('heading').boundingBox()
  expect(title?.x ?? 0).toBeGreaterThan((cover?.x ?? 0) + (cover?.width ?? 999))
  expect(lead?.height ?? 999).toBeLessThan(260)
  expect(next?.y ?? 999).toBeLessThan(600)
})
