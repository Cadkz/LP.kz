import { expect, test } from './stand'

test('главная: выбор направления меняет модель, старт и ссылку', async ({ page }) => {
  await page.goto('/')
  const tabs = page.getByRole('tab')
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
  const before = await page.getByRole('tabpanel').innerText()
  await tabs.nth(1).click()
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).not.toHaveText(before)
  await page.keyboard.press('ArrowLeft')
  await expect(tabs.first()).toBeFocused()
  const range = page.getByRole('slider', { name: 'Граница между чертежом и моделью' })
  if (await range.count()) {
    await range.focus()
    const value = await range.inputValue()
    await page.keyboard.press('ArrowRight')
    expect(await range.inputValue()).not.toBe(value)
  }
})

test('отзывы: отбор по программе и по курсу', async ({ page }) => {
  await page.goto('/reviews')
  const all = await page.locator('main li:has(blockquote)').count()
  await page
    .getByRole('navigation', { name: 'Отзывы по программам' })
    .getByRole('link')
    .nth(1)
    .click()
  await expect(page).toHaveURL(/program=/)
  expect(await page.locator('main li:has(blockquote)').count()).toBeLessThan(all)
  await page.getByRole('combobox', { name: 'Курс', exact: true }).selectOption({ index: 1 })
  await expect(page).toHaveURL(/course=/)
  await expect(page.getByRole('link', { name: 'Программа и даты курса' })).toBeVisible()
})

test('каталог: выбор в списке применяется сразу', async ({ page, viewport }) => {
  await page.goto('/courses')
  if ((viewport?.width ?? 0) < 640) await page.getByRole('button', { name: 'Фильтры' }).click()
  await page.getByRole('combobox', { name: 'Уровень' }).selectOption('start')
  await expect(page).toHaveURL(/level=start/)
  await expect(page.getByRole('link', { name: 'Сбросить' })).toBeVisible()
})

test('тренеры: кнопка программы оставляет только её тренеров', async ({ page }) => {
  await page.goto('/trainers')
  const cards = page.locator('main li a[href^="/trainers/"]')
  await expect(cards).toHaveCount(7)
  await page.getByRole('button', { name: 'Revit', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await page.getByRole('button', { name: 'Все', exact: true }).click()
  await expect(cards).toHaveCount(7)
})
