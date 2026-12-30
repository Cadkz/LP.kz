import { COURSES, expect, noSideScroll, open, putInCart, test } from './stand'

// Ответы центра 30.12.2026.

test('имя из таблицы без карточки тренера нигде не выходит', async ({ page }) => {
  for (const path of ['/schedule', '/courses', '/courses/stend-no-seats']) {
    await open(page, path)
    expect(await page.content()).not.toContain('Неизвестнов')
  }
})

test('адрес выключенного тренера ведёт к списку тренеров', async ({ page }) => {
  await page.goto('/trainers/byvshev-semen')
  await expect(page).toHaveURL(/\/trainers$/)
  await expect(page.getByText('Бывшев')).toHaveCount(0)
})

test('тренер без карточки: имя на странице курса и в каталоге, без ссылки', async ({ page }) => {
  await open(page, '/courses/stend-no-seats')
  await expect(page.locator('header p', { hasText: 'Тренер: Ольга Стендова' })).toBeVisible()
  await expect(page.locator('a', { hasText: 'Стендова' })).toHaveCount(0)
})

test('корзина: до оплаты видно, до какого дня вернём всё и что удержим', async ({ page }) => {
  await putInCart(page, COURSES.revit)
  const terms = page.getByRole('region', { name: 'Если передумаете' })
  await page.locator('input[name="payMode"][value="full"]').check()
  await expect(terms).toContainText('включительно вернём всё, что вы оплатили')
  await expect(terms).toContainText('за вычетом 20 % цены курса')
  await expect(terms).not.toContainText('Доплачивать не нужно')
  await page.locator('input[name="payMode"][value="booking"]').check()
  await expect(terms).toContainText('не вернётся: она меньше этой суммы. Доплачивать не нужно')
  await expect(terms.getByRole('link', { name: 'Правила возврата' })).toBeVisible()
  await noSideScroll(page)
})
