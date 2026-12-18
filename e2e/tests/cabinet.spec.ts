import type { Page } from '@playwright/test'
import { expect, letterTo, noSideScroll, open, pressUntil, test } from './stand'

const PASSWORD = 'Весна в Астане 2027'
const NEW_PASSWORD = 'Новый пароль 2028'

/** Регистрация или «Забыли пароль?»: кнопка со входа → почта → код из письма. */
async function codeFor(page: Page, email: string, button: string, subject: RegExp) {
  await open(page, '/cabinet')
  await pressUntil(
    () => page.getByRole('button', { name: button }).click(),
    () => expect(page.getByRole('button', { name: 'Получить код' })).toBeVisible({ timeout: 1500 }),
  )
  await page.locator('#cabinet-email').fill(email)
  await page.getByRole('button', { name: 'Получить код' }).click()
  await expect(page.locator('#cabinet-code')).toBeVisible()
  const { subject: line } = await letterTo(email, subject)
  const code = line.slice(0, 6)
  expect(code).toMatch(/^\d{6}$/)
  return code
}

async function passwordLogin(page: Page, email: string, password: string) {
  await open(page, '/cabinet')
  await page.locator('#cabinet-email').fill(email)
  await page.locator('#cabinet-password').fill(password)
  await pressUntil(
    () => page.getByRole('button', { name: 'Войти', exact: true }).click(),
    () =>
      expect(page.locator('main [role="alert"], main nav').first()).toBeVisible({ timeout: 1500 }),
  )
}

const headerLink = (page: Page) => page.locator('header a[href="/cabinet"]').first()

test('регистрация с паролем, имя в шапке, вход по паролю, выход', async ({ page, person }) => {
  const code = await codeFor(page, person.email, 'Зарегистрироваться', /код для регистрации/)
  const wrong = code === '000000' ? '111111' : '000000'
  await page.locator('#cabinet-code').fill(wrong)
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await expect(page.locator('main')).toContainText('Код не подошёл')
  await page.locator('#cabinet-code').fill(code)
  await page.getByRole('button', { name: 'Продолжить' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ещё один шаг')
  await pressUntil(
    () => page.getByRole('button', { name: 'Открыть кабинет' }).click(),
    () =>
      expect(page.locator('input[name="name"]')).toHaveAttribute('aria-invalid', 'true', {
        timeout: 1000,
      }),
  )
  await page.locator('input[name="name"]').fill(person.name)
  await page.locator('#password').fill('12345678')
  await page.locator('input[name="consent"]').check()
  await page.getByRole('button', { name: 'Открыть кабинет' }).click()
  await expect(page.locator('#password')).toHaveAttribute('aria-invalid', 'true')
  await page.locator('#password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Открыть кабинет' }).click()
  await expect(page.locator('main')).toContainText('Ближайшие группы')
  await expect(headerLink(page)).toHaveAttribute('title', 'Личный кабинет: Пётр')

  for (const path of [
    '/cabinet/profile',
    '/cabinet/orders',
    '/cabinet/certificates',
    '/cabinet/help',
  ])
    await open(page, path)
  await noSideScroll(page)

  await page.getByRole('button', { name: /Выйти/ }).first().click()
  await expect(page.locator('#cabinet-password')).toBeVisible()
  await expect(headerLink(page)).toHaveAttribute('title', 'Личный кабинет')
  await page.goto('/cabinet/profile')
  await expect(page).toHaveURL(/\/cabinet$/)
  // Код второй раз не подходит.
  const again = await page.request.post('/api/cabinet/login', {
    data: { step: 'check', email: person.email, code },
    headers: { origin: new URL(page.url()).origin },
  })
  expect(again.status()).toBe(400)

  await passwordLogin(page, person.email, 'не тот пароль')
  await expect(page.locator('main')).toContainText('Почта или пароль не подошли')
  await passwordLogin(page, person.email.toUpperCase(), PASSWORD)
  await expect(page.locator('main')).toContainText('Ближайшие группы')
  await expect(headerLink(page)).toHaveAttribute('title', 'Личный кабинет: Пётр')
})

test('забыли пароль: код на почту, новый пароль, старый больше не подходит', async ({
  page,
  person,
}) => {
  await codeFor(page, person.email, 'Зарегистрироваться', /код для регистрации/)
  const first = (await letterTo(person.email, /код для регистрации/)).subject.slice(0, 6)
  await page.locator('#cabinet-code').fill(first)
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ещё один шаг')
  // Пустая отправка — заодно ждём, пока форма оживёт: раньше вписанное стёрлось бы.
  await pressUntil(
    () => page.getByRole('button', { name: 'Открыть кабинет' }).click(),
    () =>
      expect(page.locator('input[name="name"]')).toHaveAttribute('aria-invalid', 'true', {
        timeout: 1000,
      }),
  )
  await page.locator('input[name="name"]').fill(person.name)
  await page.locator('#password').fill(PASSWORD)
  await page.locator('input[name="consent"]').check()
  await page.getByRole('button', { name: 'Открыть кабинет' }).click()
  await expect(page.locator('main')).toContainText('Ближайшие группы')
  await page.getByRole('button', { name: /Выйти/ }).first().click()
  await expect(page.locator('#cabinet-password')).toBeVisible()

  const code = await codeFor(page, person.email, 'Забыли пароль?', /код для нового пароля/)
  await page.locator('#cabinet-code').fill(code)
  await page.locator('#cabinet-new-password').fill(NEW_PASSWORD)
  await page.getByRole('button', { name: 'Сохранить пароль и войти' }).click()
  await expect(page.locator('main')).toContainText('Ближайшие группы')

  const origin = new URL(page.url()).origin
  const login = (password: string) =>
    page.request.post('/api/cabinet/login', {
      data: { step: 'password', email: person.email, password },
      headers: { origin },
    })
  expect((await login(PASSWORD)).status()).toBe(400)
  expect((await login(NEW_PASSWORD)).status()).toBe(200)
})

test('подбор пароля: после 10 ошибок вход по паролю закрыт на 15 минут', async ({ page }) => {
  await open(page, '/cabinet')
  const origin = new URL(page.url()).origin
  const email = `nobody-${Date.now()}@example.test`
  const statuses: number[] = []
  for (let i = 0; i < 11; i++) {
    const reply = await page.request.post('/api/cabinet/login', {
      data: { step: 'password', email, password: `пароль-${i}-неверный` },
      headers: { origin, 'x-forwarded-for': `10.9.${i}.1` },
    })
    statuses.push(reply.status())
  }
  expect(statuses.slice(0, 10)).toEqual(Array(10).fill(400))
  expect(statuses[10]).toBe(429)
})

test('неверная почта: понятная ошибка, письма нет', async ({ page }) => {
  await open(page, '/cabinet')
  await pressUntil(
    () => page.getByRole('button', { name: 'Зарегистрироваться' }).click(),
    () => expect(page.getByRole('button', { name: 'Получить код' })).toBeVisible({ timeout: 1500 }),
  )
  await page.locator('#cabinet-email').fill('не почта')
  await page.getByRole('button', { name: 'Получить код' }).click()
  await expect(page.locator('main')).toContainText('Проверьте почту')
})
