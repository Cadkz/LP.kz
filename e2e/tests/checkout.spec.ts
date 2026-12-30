import { ADMIN } from '../stand/settings.mjs'
import {
  COURSES,
  expect,
  fillPerson,
  letterTo,
  noSideScroll,
  open,
  putInCart,
  submitButton,
  test,
} from './stand'

// UX-аудит 25.12.2026, пачка 2: страница курса и корзина.

const isPhone = (width: number | undefined) => (width ?? 0) < 640

test('курс в записи: без группы, дат и живых занятий', async ({ page, person }) => {
  await open(page, `/courses/${COURSES.recorded.slug}`)
  const main = page.locator('main')
  await expect(page.locator('#course-buy')).toContainText('Курс в записи')
  await expect(
    page.locator('#course-buy').getByRole('button', { name: 'Узнать цену и условия' }),
  ).toBeVisible()
  await expect(main).not.toContainText(
    /наберётся\sгруппа|Даты\sпо\sзаявке|Занятия\sс\sтренером\sвживую/,
  )
  await expect(page.locator('#dates')).toHaveCount(0)
  await putInCart(page, COURSES.recorded)
  await expect(page.locator('main article')).toContainText('без группы и дат')
  await fillPerson(page, person)
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.locator('main')).toContainText('Платить сейчас ничего не нужно')
})

test('карточка записи: бонусы словом, бронь и организации — без сумм', async ({ page }) => {
  await open(page, `/courses/${COURSES.autocad.slug}`)
  const buy = page.locator('#course-buy')
  await expect(buy).toContainText(/₸\sбонусы/)
  await expect(buy).toContainText('Можно забронировать место')
  await expect(buy).toContainText('Организациям — скидка вместо бонусов')
})

test('шапка: «Выбрать курс» красная только до выбора курса', async ({ page, viewport }) => {
  test.skip((viewport?.width ?? 0) < 960, 'на телефоне этой кнопки нет')
  const color = async (path: string) => {
    await open(page, path)
    const button = page.locator('header').getByRole('link', { name: 'Выбрать курс' })
    return button.evaluate((node) => getComputedStyle(node).backgroundColor)
  }
  const red = await color('/')
  expect(await color('/courses')).toBe(red)
  expect(await color(`/courses/${COURSES.autocad.slug}`)).not.toBe(red)
  expect(await color('/cart')).not.toBe(red)
})

test('вся сумма или бронь — под курсом; доплата с датой; рассрочка без брони', async ({ page }) => {
  await putInCart(page, COURSES.autocad)
  const first = page.locator('form[data-checkout] fieldset').first()
  await expect(first.locator('input[name="payMode"]')).toHaveCount(2)
  await first.locator('input[name="payMode"]').last().check()
  await expect(first).toContainText(/остаток\s.+\sне\sпозже\s\d+\s[а-я]+/)
  // Остаток со сроком — один раз, в этом выборе (аудит 28.12.2026, № 12).
  await expect(page.locator('aside')).not.toContainText(/остаток/i)
  await page.locator('input[name="payment"][value="kaspi-credit"]').check()
  await expect(first).toContainText('бронь не нужна')
  await expect(first.locator('input[name="payMode"]').first()).toBeChecked()
  // Передумали: бронь возвращает оплату картой.
  await first.locator('input[name="payMode"]').last().check()
  await expect(page.locator('input[name="payment"][value="card"]')).toBeChecked()
  await noSideScroll(page)
})

test('Kaspi: день и время счёта — в самом способе оплаты', async ({ page }) => {
  await putInCart(page, COURSES.revit)
  const kaspi = page.locator('label', {
    has: page.locator('input[name="payment"][value="kaspi"]'),
  })
  await expect(kaspi).toContainText(
    /Счёт\sпридёт\sна\sваш\sномер\s(сегодня\s(до|после)\s\d+:\d\d|во?\s.+,\s\d+\s[а-я]+(\s\d{4})?,\sпосле\s9:00)/,
  )
})

test('телефон: «Заполнить данные», потом действие способа оплаты', async ({
  page,
  person,
  viewport,
}) => {
  test.skip(!isPhone(viewport?.width), 'полоса внизу — только на телефоне')
  await putInCart(page, COURSES.revit)
  const bar = page.locator('form [data-bottom-bar] button')
  await expect(bar).toHaveText('Заполнить данные')
  await bar.click()
  await expect(page.locator('input[name="buyer.name"]')).toBeFocused()
  await fillPerson(page, person)
  await expect(bar).toHaveText(/^(Забронировать|Оплатить)$/)
  await page.locator('input[name="payMode"]').first().check()
  await expect(bar).toHaveText('Оплатить')
  await page.locator('input[name="payment"][value="kaspi"]').check()
  await expect(bar).toHaveText('Получить счёт')
  // Согласие не отмечено — кнопка ведёт к нему, отмечено — оформляет заказ.
  await bar.click()
  await expect(page.locator('input[name="consent"]')).toBeFocused()
  await page.locator('input[name="consent"]').check()
  await bar.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заказ принят')
})

test('ошибки исчезают при переключении на организацию', async ({ page }) => {
  await putInCart(page, COURSES.autocad)
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.locator('input[name="buyer.name"]')).toHaveAttribute('aria-invalid', 'true')
  await page.getByText('Организация', { exact: true }).click()
  await expect(page.locator('form[data-checkout] [aria-invalid="true"]')).toHaveCount(0)
  await expect(page.locator('form[data-checkout] [role="alert"]')).toHaveCount(0)
  await expect(page.locator('main')).not.toContainText('пришлёт менеджер')
  await expect(page.locator('input[name="payMode"]')).toHaveCount(0)
})

test('организация платит по счёту и потом вписывает сотрудников', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(90_000)
  await putInCart(page, COURSES.autocad)
  await page.getByText('Организация', { exact: true }).click()
  await page.getByRole('button', { name: 'Больше мест' }).click()
  await page.locator('input[name="buyer.company"]').fill('ТОО «Выдуманная компания»')
  await page.locator('input[name="buyer.bin"]').fill('999940999999')
  await page.locator('input[name="buyer.address"]').fill('г. Астана, ул. Выдуманная, 1')
  await fillPerson(page, person)
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заказ принят')
  await expect(page.locator('main a[href*="/api/order/invoice"]')).toBeVisible()

  // Менеджер отметил оплату счёта — организации приходит ссылка на форму сотрудников.
  await request.post('/api/users/login', { data: ADMIN })
  const found = (await (
    await request.get(
      `/api/orders?where[buyer.email][equals]=${encodeURIComponent(person.email)}&depth=0`,
    )
  ).json()) as { docs: { id: number; number: string; invoiceToken: string; total: number }[] }
  const order = found.docs[0]
  if (!order) throw new Error('Заказа нет')
  const address = `/pay/${order.number}/people?key=${order.invoiceToken}`
  await open(page, address)
  await expect(page.locator('main')).toContainText('когда поступит оплата')
  const marked = await request.post('/api/admin/order-money', {
    data: {
      orderId: order.id,
      action: 'mark',
      key: crypto.randomUUID(),
      what: 'other',
      amount: order.total,
      method: 'invoice',
      seen: 0,
    },
    headers: { origin: new URL(page.url()).origin },
  })
  expect(marked.status(), await marked.text()).toBe(200)
  const letter = await letterTo(person.email, /^Места\sзакреплены/)
  expect(letter.text).toContain(`/pay/${order.number}/people?key=`)

  await open(page, address)
  await expect(page.locator('main')).toContainText('Сотрудник 2')
  const field = (name: string) => page.locator(`input[name$="${name}"]`)
  await field('.0.name').fill('Примерова')
  await page.getByRole('button', { name: 'Сохранить сотрудников' }).click()
  await expect(field('.0.name')).toHaveAttribute('aria-invalid', 'true')
  await field('.0.name').fill('Примерова Анна')
  await field('.0.phone').fill('+7 701 000-00-01')
  await field('.0.email').fill(`listener-${person.email}`)
  await page.getByRole('button', { name: 'Сохранить сотрудников' }).click()
  await expect(page.locator('main')).toContainText('Вписаны: Примерова Анна')
  await expect(page.locator('main')).toContainText('Остальных можно вписать позже')
  await noSideScroll(page)
  const members = (await (
    await request.get(`/api/group-members?where[order][equals]=${order.id}&depth=0&sort=id`)
  ).json()) as { docs: { name: string; email: string | null }[] }
  expect(members.docs.map((member) => member.name)).toEqual([
    'Примерова Анна',
    'Слушатель 2 (не указан)',
  ])
  // Чужой ключ форму не открывает.
  expect((await page.goto(`/pay/${order.number}/people?key=net`))?.status()).toBe(404)
})
