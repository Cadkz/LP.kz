import { test as base, expect, type Locator, type Page } from '@playwright/test'
import { OUTSIDE_URL, SITE_URL } from '../stand/settings.mjs'

export { expect }

/** Курсы стенда, которые знают тесты (e2e/stand/seed.mjs). */
export const COURSES = {
  autocad: { slug: 'stend-autocad', title: 'AutoCAD. Курс стенда' },
  revit: { slug: 'stend-revit', title: 'Revit. Курс стенда' },
  reserve: { slug: 'stend-reserve', title: 'Civil 3D. Резерв стенда' },
  noDate: { slug: 'stend-no-date', title: 'Civil 3D. Без даты' },
  recorded: { slug: 'stend-zapisi', title: 'Отопление на стенде' },
  // Для проверок, где оплачивают или считают места: группа на 10 мест, у AutoCAD они бы закончились.
  paid: { slug: 'stend-kurs-7', title: 'Учебный курс стенда № 7' },
  seats: { slug: 'stend-kurs-5', title: 'Учебный курс стенда № 5' },
  // Свободные места у группы не вписаны.
  noSeats: { slug: 'stend-no-seats', title: 'Замеры на стенде' },
}

const number = (length: number) =>
  String(Math.floor(Math.random() * 10 ** length)).padStart(length, '0')

/** Выдуманный человек: у каждого теста свой, чтобы не упереться в пределы заказов и писем. */
export type Person = { name: string; phone: string; email: string }

/** Разные «адреса сети» тестов: на сайте предел — 6 заказов в минуту с одного адреса. */
const address = () => `10.${number(2)}.${number(2)}.${number(2)}`.replace(/\.0+(?=\d)/g, '.')

type Fixtures = { person: Person; problems: string[] }

/**
 * Страница стенда: в интернет не ходит, ошибки браузера и сайта собирает — в конце теста их быть
 * не должно.
 */
export const test = base.extend<Fixtures>({
  person: async ({ browserName: _ }, use) => {
    await use({
      name: 'Выдуманный Пётр Тестович',
      phone: `+7 701 ${number(7)}`,
      email: `person-${Date.now()}-${number(5)}@example.test`,
    })
  },
  problems: [
    async ({ context, page }, use) => {
      const found: string[] = []
      await context.setExtraHTTPHeaders({ 'x-forwarded-for': address() })
      await context.route(
        (url) =>
          url.protocol.startsWith('http') && !['localhost', '127.0.0.1'].includes(url.hostname),
        (route) => route.abort(),
      )
      page.on('pageerror', (error) => found.push(`ошибка в браузере: ${error.message}`))
      page.on('response', (response) => {
        if (response.status() >= 500) found.push(`${response.status()} ${response.url()}`)
      })
      await use(found)
      expect(found).toEqual([])
    },
    { auto: true },
  ],
})

/** Страница открылась, есть один заголовок, вбок не прокручивается. */
export async function open(page: Page, path: string) {
  const response = await page.goto(path)
  expect(response?.status(), path).toBe(200)
  await expect(page.locator('h1')).toHaveCount(1)
  await noSideScroll(page)
}

export async function noSideScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(extra, `прокрутка вбок: ${page.url()}`).toBeLessThanOrEqual(0)
}

type Letter = { to: string[]; subject: string; text: string; files: number }

/** Письмо, которое сайт отправил на подставной почтовый сервер. */
export async function letterTo(email: string, subject: RegExp): Promise<Letter> {
  let found: Letter | undefined
  await expect
    .poll(
      async () => {
        const reply = await fetch(`${OUTSIDE_URL}/letters?to=${encodeURIComponent(email)}`)
        const letters = (await reply.json()) as Letter[]
        found = letters.findLast((letter) => subject.test(letter.subject))
        return Boolean(found)
      },
      { message: `письмо на ${email}: ${subject}`, timeout: 15_000 },
    )
    .toBe(true)
  if (!found) throw new Error('Письма нет')
  return found
}

/** Кладёт курс в корзину кнопкой на странице курса и ждёт оформление. */
export async function putInCart(page: Page, course: { slug: string; title: string }) {
  await open(page, `/courses/${course.slug}`)
  // На телефоне видна кнопка нижней полосы, на компьютере — карточка с ценой.
  await page
    .getByRole('button', {
      name: /^(Записаться|Записаться\sна\sкурс|В\sрезерв|Записаться\sв\sрезерв|Узнать\sо\sстарте|Заявка|Узнать\sцену|Узнать\sцену\sи\sусловия)$/,
    })
    .filter({ visible: true })
    .first()
    .click()
  await expect(page).toHaveURL(/\/cart$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /^(Оформление\sзаказа|Заявка\sна\sкурсы?)$/,
  )
  await expect(page.getByText(course.title).first()).toBeVisible()
}

export async function fillPerson(page: Page, person: Person) {
  await page.locator('input[name="buyer.name"]').fill(person.name)
  await page.locator('input[name="buyer.phone"]').fill(person.phone)
  await page.locator('input[name="buyer.email"]').fill(person.email)
}

export const submitButton = (page: Page) =>
  page.locator('form[data-checkout] button[type="submit"]')

/**
 * Подставная страница банка: скрипт Halyk заменён своим — «покупатель платит» нужную сумму, и
 * браузер возвращается на сайт, как после настоящей страницы банка.
 */
export async function useBank(
  page: Page,
  options: { amount?: number; pays?: boolean; status?: string } = {},
) {
  await page.context().route('https://test-epay.epayment.kz/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.halyk = { pay: async (payment) => {
        ${
          options.status
            ? `await fetch('${OUTSIDE_URL}/bank/pay', { method: 'POST', body: JSON.stringify({ payment, status: '${options.status}' }) });`
            : ''
        }
        ${
          options.pays === false
            ? 'location.href = payment.failureBackLink; return;'
            : `await fetch('${OUTSIDE_URL}/bank/pay', { method: 'POST', body: JSON.stringify({ payment, amount: ${options.amount ?? 'undefined'} }) });`
        }
        location.href = payment.backLink;
      } };`,
    }),
  )
}

export { SITE_URL }

/** Регистрация в кабинете по коду из письма: дальше страница открыта от имени этого человека. */
export async function register(page: Page, person: Person, password = 'Весна в Астане 2027') {
  await open(page, '/cabinet')
  await pressUntil(
    () => page.getByRole('button', { name: 'Зарегистрироваться' }).click(),
    () => expect(page.getByRole('button', { name: 'Получить код' })).toBeVisible({ timeout: 1500 }),
  )
  await page.locator('#cabinet-email').fill(person.email)
  await page.getByRole('button', { name: 'Получить код' }).click()
  await expect(page.locator('#cabinet-code')).toBeVisible()
  const code = (await letterTo(person.email, /код\sдля\sрегистрации/)).subject.slice(0, 6)
  await page.locator('#cabinet-code').fill(code)
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ещё один шаг')
  await expect(async () => {
    await page.locator('input[name="name"]').fill(person.name)
    await page.locator('#password').fill(password)
    await page.locator('input[name="consent"]').check()
    await page.getByRole('button', { name: 'Открыть кабинет' }).click()
    await expect(page.locator('main nav').first()).toBeVisible({ timeout: 3000 })
  }).toPass({ timeout: 20_000 })
  // Имя в шапке — страница ожила и запомнила вход.
  await expect(page.locator('header a[href="/cabinet"]').first()).toHaveAttribute(
    'title',
    /^Личный\sкабинет:\s/,
  )
}

/** Нажимает, пока не появится ожидаемое: первое нажатие может прийтись на ещё не загруженную страницу. */
export async function pressUntil(press: () => Promise<void>, appeared: () => Promise<void>) {
  await expect(async () => {
    await press()
    await appeared()
  }).toPass({ timeout: 15_000 })
}

/** Тексты блоков: неразрывные пробелы сайта (src/domain/nbsp.mjs) — обычными. */
export const texts = async (list: Locator) =>
  (await list.allInnerTexts()).map((text) => text.replaceAll('\u00a0', ' '))
