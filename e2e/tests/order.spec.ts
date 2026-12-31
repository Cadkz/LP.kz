import type { APIRequestContext, Page } from '@playwright/test'
import { ADMIN, OUTSIDE_URL, SITE_URL } from '../stand/settings.mjs'
import {
  COURSES,
  expect,
  fillPerson,
  letterTo,
  noSideScroll,
  open,
  type Person,
  pressUntil,
  putInCart,
  register,
  submitButton,
  test,
  useBank,
} from './stand'

// Второй UX-аудит 28.12.2026, пачка 1 «Заказ без потерь».

const field = (page: Page, name: string) => page.locator(`input[name="${name}"]`)
const title = (page: Page) => page.getByRole('heading', { level: 1 })
const send = async (page: Page) => {
  await field(page, 'consent').check()
  await submitButton(page).filter({ visible: true }).first().click()
}

type OrderDoc = {
  id: number
  number: string
  payment: string
  moneyState: string
  invoiceToken: string
  consent: { version: string; text: string }
}

/** Заказы этого человека из админки. */
async function ordersOf(request: APIRequestContext, person: Person) {
  await request.post('/api/users/login', { data: ADMIN })
  const reply = await request.get(
    `/api/orders?where[buyer.email][equals]=${encodeURIComponent(person.email)}&depth=0`,
  )
  return ((await reply.json()) as { docs: OrderDoc[] }).docs
}

test('корзина помнит вписанное в этой вкладке и до заказа; согласие — нет', async ({
  page,
  person,
  context,
}) => {
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await field(page, 'payment').and(page.locator('[value="kaspi"]')).check()
  await page.getByText('Другой человек').click()
  await field(page, 'items.0.listeners.0.name').fill('Примерова Анна')
  await page.getByText('+ Добавить комментарий').click()
  await page.locator('#comment').fill('Позвоните после обеда')
  await field(page, 'consent').check()

  await page.reload()
  await expect(field(page, 'buyer.name')).toHaveValue(person.name)
  await expect(field(page, 'buyer.phone')).toHaveValue(person.phone)
  await expect(field(page, 'buyer.email')).toHaveValue(person.email)
  await expect(field(page, 'items.0.listeners.0.name')).toHaveValue('Примерова Анна')
  await expect(page.locator('input[name="payment"][value="kaspi"]')).toBeChecked()
  await expect(page.locator('#comment')).toHaveValue('Позвоните после обеда')
  await expect(field(page, 'consent')).not.toBeChecked()

  // Организация: поля не пропадают ни от переключения, ни от похода на страницу курса.
  await page.getByText('Организация', { exact: true }).click()
  await field(page, 'buyer.company').fill('ТОО «Выдуманная компания»')
  await field(page, 'buyer.bin').fill('999940999999')
  await page.getByText('Физическое лицо', { exact: true }).click()
  await page.getByText('Организация', { exact: true }).click()
  await expect(field(page, 'buyer.company')).toHaveValue('ТОО «Выдуманная компания»')
  await page.locator(`main article a[href="/courses/${COURSES.revit.slug}"]`).click()
  await expect(page).toHaveURL(/\/courses\//)
  await page.goBack()
  await expect(field(page, 'buyer.company')).toHaveValue('ТОО «Выдуманная компания»')
  await expect(field(page, 'buyer.bin')).toHaveValue('999940999999')
  await expect(field(page, 'buyer.name')).toHaveValue(person.name)

  // В другой вкладке — пусто.
  const other = await context.newPage()
  await other.goto('/cart')
  await expect(field(other, 'buyer.name')).toHaveValue('')
  await other.close()

  // Заказ оформлен — следующая корзина чистая.
  await page.getByText('Физическое лицо', { exact: true }).click()
  await field(page, 'items.0.listeners.0.phone').fill('+7 701 000-00-02')
  await field(page, 'items.0.listeners.0.email').fill(`l-${person.email}`)
  await page.locator('input[name="payment"][value="kaspi"]').check()
  await send(page)
  await expect(title(page)).toHaveText('Заказ принят')
  await putInCart(page, COURSES.revit)
  await expect(field(page, 'buyer.name')).toHaveValue('')
  await expect(page.locator('input[name="payment"][value="card"]')).toBeChecked()
})

/** Заказ картой, банк отказал: страница оплаты этого заказа. */
async function failedCard(page: Page, person: Person) {
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="card"]').check()
  await send(page)
  await expect(page).toHaveURL(/\/pay\/.+back=fail/, { timeout: 20_000 })
}

/** Нажимает «Получить счёт в Kaspi.kz» (страница могла ещё не ожить) и ждёт ответ. */
const askKaspi = (page: Page, answer: string) =>
  pressUntil(
    async () => {
      const button = page.getByRole('button', { name: 'Получить счёт в Kaspi.kz' })
      if (await button.isEnabled({ timeout: 500 }).catch(() => false)) await button.click()
    },
    () => expect(page.locator('main')).toContainText(answer, { timeout: 3000 }),
  )

test('карта не прошла: счёт в Kaspi на тот же заказ, картой его больше не оплатить', async ({
  page,
  person,
  request,
}) => {
  await useBank(page, { pays: false })
  await failedCard(page, person)
  await askKaspi(page, 'Пришлём счёт в Kaspi.kz:')
  const main = page.locator('main')
  await expect(main).toContainText(
    /Счёт\sпридёт\sв\sKaspi\.kz\sна\sномер\s\+7\s\(701\)\s.+\s(сегодня|во?\s)/,
  )
  await expect(page.getByRole('button', { name: /Оплатить|Kaspi/ })).toHaveCount(0)
  await noSideScroll(page)
  await letterTo(person.email, /^Пришлём\sсчёт\sв\sKaspi\.kz/)

  // Заказ один и тот же; повторное нажатие (вторая вкладка) ничего не добавляет.
  const [order, ...more] = await ordersOf(request, person)
  if (!order) throw new Error('Заказа нет')
  expect(more).toEqual([])
  expect(order.payment).toBe('kaspi')
  expect(order.moneyState).toBe('waiting')
  const body = { data: { number: order.number, key: order.invoiceToken } }
  expect((await request.post('/api/pay/kaspi', body)).status()).toBe(200)
  const deliveries = (await (
    await request.get('/api/crm-deliveries?where[idempotencyKey][like]=:kaspi&limit=100&depth=0')
  ).json()) as { docs: { snapshot: { orderNumber: string } }[] }
  expect(deliveries.docs.filter((doc) => doc.snapshot.orderNumber === order.number)).toHaveLength(1)
  // Новой оплаты картой по этому заказу сайт не начинает.
  expect((await request.post('/api/pay/start', body)).status()).toBe(409)
  expect(
    (await request.post('/api/pay/kaspi', { data: { number: order.number, key: 'net' } })).status(),
  ).toBe(404)

  // Страница банка оставалась открытой, и карта всё же прошла: заказ оплачен, счёт уже не нужен.
  const { docs } = (await (
    await request.get(`/api/payments?where[order][equals]=${order.id}&depth=0`)
  ).json()) as { docs: { invoiceId: string; amount: number }[] }
  await request.post(`${OUTSIDE_URL}/bank/pay`, { data: { payment: docs[0] } })
  await page.reload()
  await expect(main).toContainText('Оплачено')
  await expect(main).not.toContainText('Пришлём счёт в Kaspi.kz')
})

test('банк ещё обрабатывает карту: счёт в Kaspi не выдаём, заказ прежний', async ({
  page,
  person,
  request,
}) => {
  await useBank(page, { pays: false, status: 'NEW' })
  await failedCard(page, person)
  await askKaspi(page, 'Банк ещё обрабатывает платёж картой')
  expect((await ordersOf(request, person))[0]?.payment).toBe('card')
})

test('дата доплаты одна: корзина, страница оплаты, письма, кабинет; остаток — сразу к оплате', async ({
  page,
  person,
}) => {
  test.setTimeout(120_000)
  await useBank(page)
  await putInCart(page, COURSES.paid)
  await fillPerson(page, person)
  await page.locator('input[name="payMode"]').last().check()
  const choice = page.locator('form[data-checkout] fieldset').first()
  const text = (await choice.innerText()).replace(/\s+/g, ' ')
  const until = text.match(/не\sпозже\s\d+\s[а-я]+(?:\s\d{4})?/)?.[0]
  if (!until) throw new Error(`Даты доплаты нет: ${text}`)
  await page.locator('input[name="payment"][value="card"]').check()
  await send(page)
  await expect(page).toHaveURL(/\/pay\/.+back=ok/, { timeout: 20_000 })

  const main = page.locator('main')
  await expect(main).toContainText(`Остаток к оплате — ${until}`)
  const next = page.getByRole('region', { name: 'Что дальше' })
  await expect(next).toContainText(until)
  await expect(next).toContainText(/Первое\sзанятие.+\d+\s[а-я]+/)
  await expect(next).toContainText('18:30–21:00')
  await expect(next).toContainText(person.email)
  await expect(next.getByRole('link', { name: 'Открыть личный кабинет' })).toBeVisible()
  await noSideScroll(page)
  expect((await letterTo(person.email, /^Заказ\sпринят/)).text).toContain(until)
  const paid = await letterTo(person.email, /^Место\sзабронировано/)
  expect(paid.text).toContain(until)
  expect(paid.text).not.toContain('₸ до старта')
  expect(paid.text).toContain('включительно вернём всё, вместе с бронью')

  await register(page, person)
  await expect(main).toContainText(until)
  const rest = page.getByRole('link', { name: 'Оплатить остаток' }).first()
  await expect(rest).toHaveAttribute('href', /^\/pay\/LP-/)
  await page.getByRole('link', { name: 'Открыть курс' }).first().click()
  await expect(page).toHaveURL(/\/cabinet\/courses\//)
  await expect(main).toContainText(until)
  await open(page, '/cabinet/orders')
  await expect(main).toContainText(`Остаток нужно оплатить ${until}`)
  await open(page, '/cabinet')
  await rest.click()
  await expect(page).toHaveURL(/\/pay\/LP-/)
  await page.getByRole('button', { name: /Оплатить\sкартой/ }).click()
  await expect(page).toHaveURL(/back=ok/, { timeout: 20_000 })
  await expect(main).toContainText('Заказ оплачен полностью')
  await expect(next).not.toContainText('остаток')
})

for (const { name, course, says, letter } of [
  {
    name: 'без даты',
    course: COURSES.noDate,
    says: 'Менеджер подберёт ближайшую группу и позвонит',
    letter: 'менеджер подберёт даты',
  },
  {
    name: 'резерв',
    course: COURSES.reserve,
    says: 'Когда откроется запись, напишем вам на почту',
    letter: 'резерв',
  },
  {
    name: 'запись',
    course: COURSES.recorded,
    says: 'расскажет о цене и условиях доступа',
    letter: 'курс в записи',
  },
])
  test(`заявка без оплаты (${name}): без оферты, со своим ответом`, async ({
    page,
    person,
    request,
  }) => {
    await putInCart(page, course)
    await expect(title(page)).toHaveText('Заявка на курс')
    const form = page.locator('form[data-checkout]')
    await expect(form).toContainText('согласие на обработку моих персональных данных')
    await expect(form.locator('a[href="/about/oferta"]')).toHaveCount(0)
    await expect(form).not.toContainText(/[Зз]аказ/)
    await expect(form).toContainText(says)
    await submitButton(page).filter({ visible: true }).first().click()
    await expect(form).toContainText(
      'Отметьте согласие на обработку данных — без него заявку не отправить',
    )
    await fillPerson(page, person)
    await send(page)
    await expect(title(page)).toHaveText('Заявка принята')
    const main = page.locator('main')
    await expect(main).toContainText(says)
    await expect(main).toContainText('Номер заявки')
    await expect(main).not.toContainText(/из\sрезерва|[Зз]аказ/)
    const mail = await letterTo(person.email, /^Заявка\sпринята/)
    expect(mail.text).toContain(says)
    expect(mail.text).toContain(letter)
    if (course !== COURSES.noDate) expect(mail.text).not.toContain('подберёт')
    const [order] = await ordersOf(request, person)
    expect(order?.consent.version).toBe('lp-apply-2026-12-28')
    expect(order?.consent.text).not.toContain('оферт')
  })

test('в корзине есть за что платить — отметка с офертой, как раньше', async ({
  page,
  person,
  request,
}) => {
  await putInCart(page, COURSES.noDate)
  await field(page, 'consent').check()
  await putInCart(page, COURSES.revit)
  await expect(title(page)).toHaveText('Оформление заказа')
  await expect(page.locator('form a[href="/about/oferta"]')).toBeVisible()
  await expect(field(page, 'consent')).not.toBeChecked()
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="kaspi"]').check()
  await send(page)
  await expect(title(page)).toHaveText('Заказ принят')
  await expect(page.locator('main')).toContainText('Курсы без оплаты: менеджер подберёт')
  expect((await ordersOf(request, person))[0]?.consent.version).toBe('lp-order-2026-12-30-short')
})

test('много мест: «5 человек», своя группа, предел с объяснением', async ({ page }) => {
  await putInCart(page, COURSES.noDate)
  const item = page.locator('main article')
  const more = page.getByRole('button', { name: 'Больше мест' })
  await more.click()
  await expect(item).toContainText('2 человека')
  await expect(item).not.toContainText('отдельную группу')
  for (let i = 0; i < 3; i++) await more.click()
  await expect(item).toContainText('5 человек')
  await expect(item).not.toContainText('5 человека')
  await expect(item.locator('a[href="/companies#request"]')).toBeVisible()

  await page.getByRole('button', { name: 'Убрать' }).click()
  await putInCart(page, COURSES.seats)
  await page.getByText('Организация', { exact: true }).click()
  for (let i = 0; i < 9; i++) await more.click()
  await expect(more).toBeDisabled()
  await expect(item).toContainText('Свободных мест в этой группе — 10')
  await noSideScroll(page)
  await item.locator('a[href="/companies#request"]').click()
  await expect(page.locator('#request')).toBeInViewport()
})

test('вошёл в кабинет — корзина знает имя и почту; гостю лишнего запроса нет', async ({
  page,
  person,
}) => {
  test.setTimeout(90_000)
  const asked: string[] = []
  page.on('request', (item) => {
    if (item.url().includes('/api/cabinet/buyer')) asked.push(item.url())
  })
  await putInCart(page, COURSES.revit)
  await page.waitForLoadState('networkidle')
  expect(asked).toEqual([])
  expect(await (await page.request.get('/api/cabinet/buyer')).json()).toEqual({})

  await register(page, person)
  await page.goto('/cart')
  await expect(field(page, 'buyer.name')).toHaveValue(person.name)
  await expect(field(page, 'buyer.email')).toHaveValue(person.email)
  // Своё, вписанное руками, кабинет не перебивает.
  await field(page, 'buyer.name').fill('Другой Человек')
  await page.reload()
  await expect(field(page, 'buyer.email')).toHaveValue(person.email)
  await expect(field(page, 'buyer.name')).toHaveValue('Другой Человек')
})

test('компаниям: «от» — цена для организации, как в корзине', async ({ page }) => {
  await open(page, '/companies')
  const text = await page.locator('main').innerText()
  const from = Number(text.match(/от\s([\d\s]+)\s₸\sза\sчеловека/)?.[1]?.replace(/\D/g, ''))
  await putInCart(page, { slug: 'stend-kurs-1', title: 'Учебный курс стенда № 1' })
  await page.getByText('Организация', { exact: true }).click()
  const total = page.locator('main article').getByText(/^[\d\s]+\s₸$/)
  await expect(total.first()).toBeVisible()
  expect(Number((await total.first().innerText()).replace(/\D/g, ''))).toBe(from)
})

test('код из письма: страница обновилась — шаг и почта на месте', async ({ page, person }) => {
  await open(page, '/cabinet')
  await expect(async () => {
    await page.getByRole('button', { name: 'Зарегистрироваться' }).click()
    await expect(page.getByRole('button', { name: 'Получить код' })).toBeVisible({ timeout: 1500 })
  }).toPass({ timeout: 15_000 })
  await page.locator('#cabinet-email').fill(person.email)
  await page.getByRole('button', { name: 'Получить код' }).click()
  await expect(page.locator('#cabinet-code')).toBeVisible()
  await page.reload()
  await expect(page.locator('#cabinet-code')).toBeVisible()
  await expect(page.locator('main')).toContainText(person.email)
  await expect(
    page.getByRole('button', { name: /Прислать\sещё\sраз\sчерез\s\d+\sс/ }),
  ).toBeDisabled()
  const code = (await letterTo(person.email, /код\sдля\sрегистрации/)).subject.slice(0, 6)
  await page.locator('#cabinet-code').fill(code)
  await page.getByRole('button', { name: 'Продолжить' }).click()
  await expect(title(page)).toHaveText('Ещё один шаг')
  // Код принят — помнить больше нечего.
  expect(await page.evaluate(() => sessionStorage.getItem('lp.cabinet.code'))).toBeNull()
})

test('экран 1200 с полосой прокрутки Windows: шапка помещается на всех страницах', async ({
  playwright,
}, info) => {
  test.skip(info.project.name !== '1440', 'ширина задаётся в самой проверке')
  test.setTimeout(120_000)
  const browser = await playwright.chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] })
  const page = await browser.newPage({
    baseURL: SITE_URL,
    viewport: { width: 1200, height: 800 },
  })
  for (const path of [
    '/',
    '/courses',
    `/courses/${COURSES.autocad.slug}`,
    `/courses/${COURSES.noDate.slug}`,
    `/courses/${COURSES.recorded.slug}`,
    '/schedule',
    '/schedule?view=calendar',
    '/trainers',
    '/reviews',
    '/news',
    '/about',
    '/about/oferta',
    '/contacts',
    '/companies',
    '/certification',
    '/request?kind=question',
    '/search?q=Revit',
    '/cart',
    `/cart?add=${COURSES.autocad.slug}`,
    '/cabinet',
    '/net-takoy-stranicy',
  ]) {
    await page.goto(path)
    // Полоса появляется, только когда странице есть куда прокручиваться.
    const wide = await page.evaluate(() => {
      document.documentElement.style.overflowY = 'scroll'
      return document.documentElement.clientWidth
    })
    expect(wide, path).toBe(1185)
    await noSideScroll(page)
    const phones = page.getByRole('region', { name: 'Адрес и телефоны' }).getByRole('link')
    await expect(phones.filter({ visible: true }), path).toHaveCount(1)
    const box = await phones.filter({ visible: true }).boundingBox()
    expect((box?.x ?? 0) + (box?.width ?? 0), path).toBeLessThanOrEqual(1185 - 32)
    await page.mouse.wheel(0, 900)
    await noSideScroll(page)
  }
  await browser.close()
})

for (const [how, status, course] of [
  ['отказал', 401, 13],
  ['сломан', 503, 17],
] as const)
  test(`банк ${how}: без совета «другой картой», счёт в Kaspi — первым`, async ({
    page,
    person,
    problems,
    request,
  }) => {
    await putInCart(page, {
      slug: `stend-kurs-${course}`,
      title: `Учебный курс стенда № ${course}`,
    })
    await fillPerson(page, person)
    const pay = page.locator('aside button[type="submit"]')
    const amount = Number((await pay.innerText()).replace(/\D/g, ''))
    await request.post(`${OUTSIDE_URL}/bank/refuse`, { data: { amount, status } })
    await page.locator('input[name="payment"][value="card"]').check()
    await send(page)
    await expect(page).toHaveURL(/\/pay\/[^/]+\?key=/, { timeout: 20_000 })
    const main = page.locator('main')
    await expect(main).toContainText('Оплата картой временно не работает')
    await expect(main).toContainText('Деньги не списаны')
    await expect(main).not.toContainText(/другой\sкартой|через\sминуту/)
    await page.getByRole('button', { name: 'Попробовать картой ещё раз' }).click()
    await expect(main).toContainText('Деньги не списаны, заказ сохранён')
    await noSideScroll(page)
    await askKaspi(page, 'Пришлём счёт в Kaspi.kz:')
    // Отказ и сбой банка сайт честно отдаёт кодом 503 — здесь это не поломка.
    expect(problems.every((text) => /^503 .+\/api\/pay\/start$/.test(text))).toBe(true)
    problems.length = 0
  })
