import { COURSES, expect, noSideScroll, open, test, texts } from './stand'

// Пачка 3 UX-аудита 25.12.2026: каталог частями, резерв свёрнут, календарь с записью, свой текст курса.

test('каталог: три части, тренер в карточке, экзамена нет', async ({ page }) => {
  await open(page, '/courses')
  expect(await texts(page.locator('main h2'))).toEqual([
    'Ближайшие группы',
    'По заявке',
    'Курсы в записи',
  ])
  const card = (part: string, slug: string) =>
    page.locator(`section#${part} a[href="/courses/${slug}"]`)
  await expect(card('groups', COURSES.autocad.slug)).toContainText('Тренер: Пётр Примеров')
  await expect(card('request', COURSES.noDate.slug)).toHaveCount(1)
  await expect(card('recorded', COURSES.recorded.slug)).toBeVisible()
  await expect(page.locator('main a[href="/courses/stend-ekzamen"]')).toHaveCount(0)
  await page
    .getByRole('navigation', { name: 'Части каталога' })
    .getByRole('link', { name: /По\sзаявке/ })
    .click()
  await expect(page.getByRole('heading', { name: 'По заявке' })).toBeInViewport()
})

test('каталог: «Показать ещё» раскрывает только свою часть', async ({ page }) => {
  await open(page, '/courses')
  const groups = page.locator('section#groups li:visible')
  await expect(groups).toHaveCount(12)
  await page
    .locator('section#groups')
    .getByRole('button', { name: /Показать\sещё/ })
    .click()
  expect(await groups.count()).toBeGreaterThan(12)
  await expect(page.locator('section#request li:visible')).toHaveCount(6)
})

test('экзамен открывается по адресу, в поиске его нет среди курсов', async ({ page }) => {
  await open(page, '/courses/stend-ekzamen')
  await open(page, '/search?q=экзамен')
  await expect(page.locator('main a[href="/certification"]').first()).toBeVisible()
  await expect(page.locator('main a[href="/courses/stend-ekzamen"]')).toHaveCount(0)
})

test('календарь: нажатие на курс — цена и запись', async ({ page }, info) => {
  test.skip(info.project.name === '390', 'на телефоне день ведёт к группе ниже')
  await page.goto('/schedule?view=calendar')
  const group = page.locator('main ol button[popovertarget]').first()
  await expect(group).toContainText('18:30')
  const card = page.getByRole('dialog')
  await expect(card).toBeHidden()
  await group.click()
  await expect(card).toBeVisible()
  await expect(card).toContainText('18:30–21:00')
  await expect(card).toContainText('₸')
  await expect(card.getByRole('link', { name: 'Программа курса' })).toBeVisible()
  await noSideScroll(page)
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
  await group.click()
  await card.getByRole('button', { name: /Записаться/ }).click()
  await expect(page).toHaveURL(/\/cart/)
})

test('расписание: выбрали программу — резерв раскрыт', async ({ page }) => {
  await page.goto('/schedule?program=civil-3d')
  await expect(page.getByRole('button', { name: 'В резерв' }).first()).toBeVisible()
})

test('курс: свой текст «Подробнее о курсе» вместо вступления', async ({ page }) => {
  await open(page, `/courses/${COURSES.autocad.slug}`)
  const about = page.locator('#intro')
  await expect(about).toContainText('от пустого листа до печати')
  await expect(about).toContainText('уверенно пользоваться компьютером')
  await expect(about).not.toContainText('Выдуманный курс для автопроверки')
  await expect(page.locator('main')).toContainText('40 академических часов')
})
