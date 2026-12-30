import type { Page } from '@playwright/test'
import { ADMIN } from '../stand/settings.mjs'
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
  const code = await codeFor(page, person.email, 'Зарегистрироваться', /код\sдля\sрегистрации/)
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
  await codeFor(page, person.email, 'Зарегистрироваться', /код\sдля\sрегистрации/)
  const first = (await letterTo(person.email, /код\sдля\sрегистрации/)).subject.slice(0, 6)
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
  // Кабинет только что открылся заново: первое нажатие может прийтись на ещё не ожившую страницу.
  await pressUntil(
    async () => {
      const exit = page.getByRole('button', { name: /Выйти/ }).first()
      if (await exit.isEnabled({ timeout: 500 }).catch(() => false)) await exit.click()
    },
    () => expect(page.locator('#cabinet-password')).toBeVisible({ timeout: 3000 }),
  )

  const code = await codeFor(page, person.email, 'Забыли пароль?', /код\sдля\sнового\sпароля/)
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

/** День со сдвигом от сегодня — как в выдуманных данных стенда. */
const day = (shift: number) =>
  `${new Date(Date.now() + shift * 86_400_000).toISOString().slice(0, 10)}T12:00:00.000Z`

test('анкета слушателя: три шага, ФИО — в сертификат, отзыв — черновиком', async ({
  page,
  person,
  request,
}) => {
  const code = await codeFor(page, person.email, 'Зарегистрироваться', /код\sдля\sрегистрации/)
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
  await page.locator('#password').fill(PASSWORD)
  await page.locator('input[name="consent"]').check()
  await page.getByRole('button', { name: 'Открыть кабинет' }).click()
  await expect(page.locator('main')).toContainText('Ближайшие группы')

  // Сотрудник записывает его в группу, которая закончилась вчера.
  await request.post('/api/users/login', { data: ADMIN })
  const create = async (path: string, data: Record<string, unknown>) => {
    const reply = await request.post(path, { data })
    expect(reply.ok()).toBe(true)
    return ((await reply.json()) as { doc: { id: number } }).doc.id
  }
  const launch = await create('/api/launches', {
    status: 'started',
    source: 'admin',
    titleInSheet: 'Анкета. Курс стенда',
    start: day(-3),
    end: day(-1),
    days: 2,
    time: '18:30–21:00',
    format: 'online',
  })
  const group = await create('/api/study-groups', {
    launch,
    lessons: [{ date: day(-3) }, { date: day(-1) }],
  })
  const member = await create('/api/group-members', {
    group,
    name: person.name,
    email: person.email,
  })

  await open(page, '/cabinet')
  await expect(page.locator('main')).toContainText('Заполните анкету слушателя')
  await page.getByRole('link', { name: 'Анкета. Курс стенда' }).click()
  const survey = page.getByRole('region', { name: 'Анкета слушателя' })
  await expect(survey.locator('input[name="name"]')).toHaveValue(person.name)
  await expect(survey.locator('input[name="email"]')).toHaveValue(person.email)
  // Компания и должность обязательны: «Далее» не пускает и отмечает поле.
  await pressUntil(
    () => survey.getByRole('button', { name: 'Далее' }).click(),
    () =>
      expect(survey.locator('input[name="company"]')).toHaveAttribute('aria-invalid', 'true', {
        timeout: 1000,
      }),
  )
  await survey.locator('input[name="company"]').fill('ТОО «Стенд»')
  await survey.locator('input[name="position"]').fill('Инженер-проектировщик')
  await survey.locator('input[name="phone"]').fill(person.phone)
  await survey.getByRole('radio', { name: 'Да, оправдал полностью' }).check()
  await survey.getByRole('button', { name: 'Далее' }).click()

  await expect(survey.getByText('Оцените от 1 до 5')).toBeVisible()
  await survey.getByRole('button', { name: 'Далее' }).click()
  await expect(survey.locator('fieldset[aria-invalid="true"]')).toHaveCount(4)
  for (const [name, score] of [
    ['rateTrainer', 5],
    ['rateOrganization', 3],
    ['ratePlatform', 5],
    ['rateManager', 4],
  ] as const)
    await survey.locator(`input[name="${name}"][value="${score}"]`).check()
  await survey.getByRole('button', { name: 'Далее' }).click()

  await survey.locator('textarea[name="review"]').fill('Понятно объясняют, много практики.')
  await survey.locator('input[name="publishOk"]').check()
  await survey.getByRole('button', { name: 'Отправить анкету' }).click()
  await expect(page.getByRole('complementary', { name: 'О курсе' })).toContainText(
    `Анкета отправлена. Сертификат выпишем на имя: ${person.name}`,
  )
  await expect(survey).toHaveCount(0)
  await noSideScroll(page)

  // В админке: анкета, ФИО для сертификата и черновик отзыва (на сайте ещё не виден).
  const found = (await (
    await request.get(`/api/course-surveys?where[member][equals]=${member}&depth=0`)
  ).json()) as { docs: { rateOrganization: number; company: string; reviewDraft: number }[] }
  expect(found.docs).toHaveLength(1)
  expect(found.docs[0]?.rateOrganization).toBe(3)
  expect(found.docs[0]?.company).toBe('ТОО «Стенд»')
  const saved = (await (await request.get(`/api/group-members/${member}`)).json()) as {
    certificateName: string
  }
  expect(saved.certificateName).toBe(person.name)
  const review = (await (
    await request.get(`/api/reviews/${found.docs[0]?.reviewDraft}`)
  ).json()) as { status: string; text: string }
  expect(review.status).toBe('draft')
  expect(review.text).toBe('Понятно объясняют, много практики.')
})

test('кабинет открыт не больше чем на двух устройствах', async ({ page, person, browser }) => {
  const code = await codeFor(page, person.email, 'Зарегистрироваться', /код\sдля\sрегистрации/)
  await page.locator('#cabinet-code').fill(code)
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await expect(async () => {
    await page.locator('input[name="name"]').fill(person.name)
    await page.locator('#password').fill(PASSWORD)
    await page.locator('input[name="consent"]').check()
    await page.getByRole('button', { name: 'Открыть кабинет' }).click()
    await expect(page.locator('main')).toContainText('Ближайшие группы', { timeout: 3000 })
  }).toPass({ timeout: 20_000 })

  const devices = await Promise.all([browser.newContext(), browser.newContext()])
  const [second, third] = await Promise.all(devices.map((device) => device.newPage()))
  if (!second || !third) throw new Error('Нет страниц')
  await passwordLogin(second, person.email, PASSWORD)
  await expect(second.locator('main')).toContainText('Ближайшие группы')
  await open(page, '/cabinet/profile')
  await expect(page).toHaveURL(/\/cabinet\/profile$/)

  await passwordLogin(third, person.email, PASSWORD)
  await expect(third.locator('main')).toContainText('Ближайшие группы')
  await page.goto('/cabinet/profile')
  await expect(page).toHaveURL(/\/cabinet$/)
  await expect(page.locator('main')).toContainText('Вход на этом устройстве закрыт')
  await second.goto('/cabinet/profile')
  await expect(second).toHaveURL(/\/cabinet\/profile$/)
  await Promise.all(devices.map((device) => device.close()))
})
