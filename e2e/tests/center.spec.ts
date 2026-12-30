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
  // Коротко — сразу, полностью — по «Подробнее» (30.12.2026).
  await expect(terms.locator('summary')).toContainText(
    'включительно вернём всё. Позже — перенос или возврат',
  )
  await expect(terms.locator('summary')).toContainText('удержим')
  await terms.getByText('Подробнее').click()
  await expect(terms).toContainText('включительно вернём всё, что вы оплатили')
  await expect(terms).toContainText('за вычетом 20 % цены курса')
  await expect(terms).not.toContainText('Доплачивать не нужно')
  await page.locator('input[name="payMode"][value="booking"]').check()
  await expect(terms.locator('summary')).toContainText('бронь не вернётся')
  await expect(terms).toContainText('не вернётся: она меньше этой суммы. Доплачивать не нужно')
  await expect(terms.getByRole('link', { name: 'Правила возврата' })).toBeVisible()
  await noSideScroll(page)
})

test('корзина: итог с кнопкой помещается на экран ноутбука', async ({ page }, info) => {
  test.skip(info.project.name !== '1440', 'На телефоне итог — внизу страницы')
  await putInCart(page, COURSES.revit)
  const total = page.locator('aside[aria-labelledby="cart-total"]')
  for (const mode of ['full', 'booking']) {
    await page.locator(`input[name="payMode"][value="${mode}"]`).check()
    const box = await total.boundingBox()
    expect(box?.height ?? 999, mode).toBeLessThan(600)
  }
})

test('корзина: сначала вся сумма, бронь — по выбору и помнится', async ({ page }) => {
  await putInCart(page, COURSES.revit)
  await expect(page.locator('input[name="payMode"][value="full"]')).toBeChecked()
  await page.locator('input[name="payMode"][value="booking"]').check()
  await page.reload()
  await expect(page.locator('input[name="payMode"][value="booking"]')).toBeChecked()
})

test('корзина: Лайни на своём месте и не закрывает согласие и кнопку', async ({ page }, info) => {
  await putInCart(page, COURSES.revit)
  const laini = page.getByRole('button', { name: /^Спросить\sЛайни/ }).filter({ visible: true })
  const phone = info.project.name !== '1440'
  const sizes = phone
    ? [
        [390, 844],
        [768, 1024],
      ]
    : [
        [1440, 900],
        [1366, 768],
        [1280, 720],
        [1185, 800],
        [1024, 768],
      ]
  for (const [width = 0, height = 0] of sizes) {
    await page.setViewportSize({ width, height })
    await expect(laini).toHaveCount(1)
    await noSideScroll(page)
    if (phone) continue
    const fox = await laini.boundingBox()
    for (const selector of ['input[name="consent"]', 'aside button[type="submit"]']) {
      const box = await page.locator(selector).boundingBox()
      if (!fox || !box) throw new Error(`Не видно: ${selector}`)
      const apart = box.x + box.width <= fox.x || box.y + box.height <= fox.y
      expect(apart, `${width}: ${selector} ${JSON.stringify({ box, fox })}`).toBe(true)
    }
  }
  await laini.click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
