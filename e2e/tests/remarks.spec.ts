import type { Page } from '@playwright/test'
import { expect, letterTo, noSideScroll, open, pressUntil, test } from './stand'

/** Замечания владельца 29.12.2026: одинаковые карточки, короткие тексты, фото и имя в кабинете. */

test('«очно» и «онлайн» — без «в классе», «вживую» и «по запросу и для компаний»', async ({
  page,
}) => {
  for (const path of ['/', '/about', '/courses', '/companies', '/certification', '/schedule']) {
    await open(page, path)
    await expect(page.locator('body')).not.toContainText(
      /вживую\sонлайн|онлайн,\sвживую|в\sклассе|Очно\sв\sАстане|по\sзапросу\sи\sдля\sкомпаний/,
    )
  }
})

test('отзывы на главной — одного размера', async ({ page }, info) => {
  test.skip(info.project.name !== '1440', 'Три в ряд — только на компьютере')
  await open(page, '/')
  const cards = page.locator('main li:has(blockquote)')
  const heights = await cards.evaluateAll((all) => all.map((card) => card.clientHeight))
  expect(heights.length).toBeGreaterThan(1)
  expect(new Set(heights).size).toBe(1)
})

/** Картинка 600 × 800 одного цвета — рисует сам браузер. */
async function picture(page: Page) {
  const url = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 600
    canvas.height = 800
    const context = canvas.getContext('2d')
    if (context) {
      context.fillStyle = 'teal'
      context.fillRect(0, 0, 600, 800)
    }
    return canvas.toDataURL('image/png')
  })
  return Buffer.from(url.split(',')[1] ?? '', 'base64')
}

test('кабинет: имя вместо фамилии в шапке, фото — загрузить и убрать', async ({
  page,
  person,
}, info) => {
  await open(page, '/cabinet')
  await pressUntil(
    () => page.getByRole('button', { name: 'Зарегистрироваться' }).click(),
    () => expect(page.getByRole('button', { name: 'Получить код' })).toBeVisible({ timeout: 1500 }),
  )
  await page.locator('#cabinet-email').fill(person.email)
  await page.getByRole('button', { name: 'Получить код' }).click()
  await expect(page.locator('#cabinet-code')).toBeVisible()
  const { subject } = await letterTo(person.email, /код\sдля\sрегистрации/)
  await page.locator('#cabinet-code').fill(subject.slice(0, 6))
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ещё один шаг')
  // Страница могла ожить уже после ввода и очистить поля — заполняем заново при каждой попытке.
  await pressUntil(
    async () => {
      await page.locator('input[name="name"]').fill('Сергей Пестриков')
      await page.locator('#password').fill('Весна в Астане 2027')
      await page.locator('input[name="consent"]').check()
      await page.getByRole('button', { name: 'Открыть кабинет' }).click()
    },
    () => expect(page.locator('main nav').first()).toBeVisible({ timeout: 3000 }),
  )
  const link = page.locator('header a[href="/cabinet"]').first()
  await expect(link).toHaveAttribute('aria-label', 'Личный кабинет: Сергей')

  await open(page, '/cabinet/profile')
  const input = page.locator('input[type="file"]')
  await input.setInputFiles({ name: 'a.txt', mimeType: 'image/png', buffer: Buffer.from('нет') })
  await expect(page.locator('main [role="alert"]')).toContainText('Не получилось открыть фото')
  await input.setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await picture(page) })
  await expect(page.getByRole('button', { name: 'Заменить фото' })).toBeVisible()
  await expect(page.locator('main aside img')).toHaveAttribute('src', /^data:image\/webp/)
  await expect(link.locator('img')).toHaveCount(1)
  await noSideScroll(page)

  // Открыли заново — фото на месте; чужой без входа его поменять не может.
  await page.reload()
  await expect(page.locator('main aside img')).toHaveCount(1)
  const stranger = await page.request.fetch('/api/cabinet/avatar', {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: 'lp-student=x' },
    data: { photo: null },
  })
  expect(stranger.status()).toBeGreaterThanOrEqual(400)

  await pressUntil(
    () => page.getByRole('button', { name: 'Убрать' }).click(),
    () =>
      expect(page.getByRole('button', { name: 'Загрузить фото' })).toBeVisible({ timeout: 3000 }),
  )
  await expect(link.locator('img')).toHaveCount(0)
  expect(info.errors).toHaveLength(0)
})
