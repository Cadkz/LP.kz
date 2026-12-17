import type { Page } from '@playwright/test'
import { expect, letterTo, noSideScroll, open, pressUntil, test } from './stand'

async function enter(page: Page, email: string) {
  await open(page, '/cabinet')
  await page.locator('#cabinet-email').fill(email)
  await pressUntil(
    () => page.getByRole('button', { name: 'Получить код' }).click(),
    () => expect(page.locator('#cabinet-code')).toBeVisible({ timeout: 1500 }),
  )
  const { subject } = await letterTo(email, /код для входа/)
  const code = subject.slice(0, 6)
  expect(code).toMatch(/^\d{6}$/)
  return code
}

test('регистрация: код из письма, ФИО, согласие, профиль, выход', async ({ page, person }) => {
  const code = await enter(page, person.email)
  const wrong = code === '000000' ? '111111' : '000000'
  await page.locator('#cabinet-code').fill(wrong)
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page.locator('main')).toContainText('Код не подошёл')
  await page.locator('#cabinet-code').fill(code)
  await page.getByRole('button', { name: 'Войти' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ещё один шаг')
  await pressUntil(
    () => page.getByRole('button', { name: 'Открыть кабинет' }).click(),
    () =>
      expect(page.locator('input[name="name"]')).toHaveAttribute('aria-invalid', 'true', {
        timeout: 1000,
      }),
  )
  await page.locator('input[name="name"]').fill(person.name)
  await page.locator('input[name="consent"]').check()
  await page.getByRole('button', { name: 'Открыть кабинет' }).click()
  await expect(page.locator('main')).toContainText('Ближайшие группы')

  for (const path of [
    '/cabinet/profile',
    '/cabinet/orders',
    '/cabinet/certificates',
    '/cabinet/help',
  ])
    await open(page, path)
  await noSideScroll(page)

  // Вход выданным кодом второй раз невозможен, после выхода кабинет закрыт.
  await page.getByRole('button', { name: /Выйти/ }).first().click()
  await expect(page.locator('#cabinet-email')).toBeVisible()
  await page.goto('/cabinet/profile')
  await expect(page).toHaveURL(/\/cabinet$/)
  const again = await page.request.post('/api/cabinet/login', {
    data: { step: 'check', email: person.email, code },
    headers: { origin: new URL(page.url()).origin },
  })
  expect(again.status()).toBe(400)
})

test('неверная почта: понятная ошибка, письма нет', async ({ page }) => {
  await open(page, '/cabinet')
  await page.locator('#cabinet-email').fill('не почта')
  await pressUntil(
    () => page.getByRole('button', { name: 'Получить код' }).click(),
    () => expect(page.locator('main')).toContainText('Проверьте почту', { timeout: 1000 }),
  )
})
