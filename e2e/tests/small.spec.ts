import type { Page } from '@playwright/test'
import { ADMIN } from '../stand/settings.mjs'
import {
  COURSES,
  expect,
  fillPerson,
  letterTo,
  noSideScroll,
  open,
  type Person,
  putInCart,
  register,
  SITE_URL,
  submitButton,
  test,
  useBank,
} from './stand'

// Второй UX-аудит 28.12.2026, пачка 4 «Мелочи».

const title = (page: Page) => page.getByRole('heading', { level: 1 })
const pick = (page: Page, method: string) =>
  page.locator(`input[name="payment"][value="${method}"]`).check()
const send = async (page: Page) => {
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
}
const plain = async (page: Page, selector: string) =>
  (await page.locator(selector).innerText()).replace(/\s+/g, ' ')
const times = (text: string, word: RegExp) => text.match(word)?.length ?? 0
/** Подсказка «Вы уже оформили…» стоит у кнопки. */
const hint = (page: Page) => page.locator('aside').getByText(/Вы\sуже/)

async function orderByKaspi(page: Page, person: Person, course = COURSES.revit) {
  await putInCart(page, course)
  await fillPerson(page, person)
  await pick(page, 'kaspi')
  await send(page)
  await expect(title(page)).toHaveText('Заказ принят')
}

test('«Места есть» — только когда число мест вписано', async ({ page }) => {
  await putInCart(page, COURSES.noSeats)
  const item = page.locator('main article')
  await expect(item).toContainText('Место закрепим за вами сразу после оплаты')
  await expect(item).not.toContainText('Места есть')
  await page.getByRole('button', { name: 'Убрать' }).click()
  await putInCart(page, COURSES.revit)
  await expect(item).toContainText('Места есть. Место закрепим')
})

test('бронь: остаток и правила — по одному разу; у курсов с разными стартами срок свой', async ({
  page,
}) => {
  const form = 'form[data-checkout]'
  await putInCart(page, COURSES.revit)
  await page.locator('input[name="payMode"]').last().check()
  await expect(page.locator(form)).toContainText('включительно вернём всё, вместе с бронью')
  const one = await plain(page, form)
  expect(times(one, /остаток\s[\d\s]+₸/gi), one).toBe(1)
  expect(times(one, /не\sпозже\s\d+\s[а-я]+/g), one).toBe(1)
  expect(times(one, /Бронь\sвходит\sв\sцену\sкурса/g), one).toBe(1)
  // Видна одна фраза о возврате; полные условия свёрнуты (30.12.2026).
  expect(times(one, /бронь\sне\sвернётся/gi), one).toBe(1)
  expect(times(one, /вместе\sс\sбронью/gi), one).toBe(0)
  await expect(page.locator('aside')).toContainText('Стоимость обучения')
  await expect(page.locator('aside')).toContainText('К оплате сейчас')

  await putInCart(page, COURSES.autocad)
  await page.locator('input[name="payMode"]').last().check()
  const choice = page.locator(`${form} fieldset`).first()
  for (const course of [COURSES.revit, COURSES.autocad])
    await expect(choice.getByRole('listitem').filter({ hasText: course.title })).toContainText(
      /₸\s—\sне\sпозже\s\d+\s[а-я]+/,
    )
  await noSideScroll(page)
})

test('обновили страницу после заказа: итог и счёт на месте, ушли — корзина пустая', async ({
  page,
  person,
}) => {
  await putInCart(page, COURSES.autocad)
  await page.getByText('Организация', { exact: true }).click()
  await page.locator('input[name="buyer.company"]').fill('ТОО «Выдуманная компания»')
  await page.locator('input[name="buyer.bin"]').fill('999940999999')
  await page.locator('input[name="buyer.address"]').fill('г. Астана, ул. Выдуманная, 1')
  await fillPerson(page, person)
  await pick(page, 'invoice')
  await send(page)
  await expect(title(page)).toHaveText('Заказ принят')
  const link = page.locator('main a[href*="/api/order/invoice"]').first()
  const href = await link.getAttribute('href')
  const number =
    (await plain(page, 'main')).match(/Номер\sзаказа:\s(LP-[\w-]+)/)?.[1] ?? 'нет номера'
  for (let i = 0; i < 2; i++) {
    await page.reload()
    await expect(title(page)).toHaveText('Заказ принят')
    await expect(link).toHaveAttribute('href', href ?? '')
    await expect(page.locator('main')).toContainText(number)
    await noSideScroll(page)
  }
  await page.getByRole('link', { name: 'Вернуться в каталог' }).click()
  await expect(page).toHaveURL(/\/courses$/)
  await page.goto('/cart')
  await expect(title(page)).toHaveText('Корзина')
  await expect(page.locator('main')).toContainText('Корзина пуста')
})

test('обновили страницу, а потом положили новый курс: показываем корзину', async ({
  page,
  person,
}) => {
  await orderByKaspi(page, person)
  const said = (await plain(page, 'main')).match(/на\sваш\sномер\s(.+?)\s—\sоплатите/)?.[1]
  await page.reload()
  await expect(page.locator('main')).toContainText(`на ваш номер ${said}`)
  await putInCart(page, COURSES.autocad)
  await page.reload()
  await expect(title(page)).toHaveText('Оформление заказа')
})

test('вернулись со страницы банка кнопкой «Назад»: заказ и кнопка оплаты на месте', async ({
  page,
  person,
}) => {
  // Банк не открылся: сайт остаётся на итоге, как и после возврата.
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await pick(page, 'card')
  await send(page)
  await expect(title(page)).toHaveText('Заказ принят')
  await page.reload()
  const main = page.locator('main')
  await expect(main).toContainText('Оплатить картой можно по кнопке ниже')
  await expect(main).not.toContainText('Сейчас откроется')
  await useBank(page)
  await page.getByRole('button', { name: /Оплатить\sкартой/ }).click()
  await expect(page).toHaveURL(/\/pay\/.+back=ok/, { timeout: 20_000 })
  await page.goto('/cart')
  await expect(main).toContainText('Корзина пуста')
})

test('такой же заказ: подсказка со ссылкой, оформить ещё раз можно, чужому — ни слова', async ({
  page,
  person,
  browser,
  request,
}) => {
  test.setTimeout(120_000)
  await orderByKaspi(page, person)
  const said = (await plain(page, 'main')).match(/на\sваш\sномер\s(.+?)\s—\sоплатите/)?.[1]
  if (!said) throw new Error('Корзина не назвала день счёта')

  await putInCart(page, COURSES.revit)
  await page.locator('input[name="buyer.phone"]').fill('+7 701 000-00-09')
  const asked = page.waitForResponse('**/api/cart/same')
  await page.locator('input[name="buyer.phone"]').blur()
  expect(await (await asked).json()).toEqual({ order: null })
  await expect(hint(page)).toHaveCount(0)
  await fillPerson(page, person)
  await expect(hint(page)).toContainText('Вы уже оформили этот курс')
  await noSideScroll(page)

  // Другая группа или курс — не повтор.
  await page.getByRole('button', { name: 'Убрать' }).click()
  await putInCart(page, COURSES.autocad)
  await fillPerson(page, person)
  const known = await page.evaluate(() => JSON.parse(localStorage.getItem('lp.orders.v1') ?? '[]'))
  expect(known).toHaveLength(1)
  const same = async (course: string, phone: string) => {
    const reply = await page.request.post('/api/cart/same', {
      data: { items: [{ course, launch: null }], phone, known },
    })
    return reply.json()
  }
  expect(await same(COURSES.autocad.slug, person.phone)).toEqual({ order: null })
  // Тот же курс, но заявка без даты; тот же браузер, но телефон чужой.
  expect(await same(COURSES.revit.slug, person.phone)).toEqual({ order: null })
  await expect(hint(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Убрать' }).click()

  // Прежний заказ открывается и ждёт счёта в тот же день и час.
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await hint(page).getByRole('link', { name: 'Посмотреть заказ' }).click()
  await expect(page).toHaveURL(/\/pay\/LP-/)
  await expect(title(page)).toHaveText('Ваш заказ')
  await expect(page.locator('main')).toContainText('Пришлём счёт в Kaspi.kz')
  await expect(page.locator('main')).toContainText(said)
  await expect(page.getByRole('button', { name: /Оплатить/ })).toHaveCount(0)
  await noSideScroll(page)

  // Чужой телефон в другом браузере и без ключа ничего не узнаёт.
  const stranger = await browser.newContext()
  const items = [{ course: COURSES.revit.slug, launch: null }]
  const reply = await stranger.request.post(`${SITE_URL}/api/cart/same`, {
    data: { items, phone: person.phone, known: [{ number: 'LP-0', key: 'net' }] },
  })
  expect(await reply.json()).toEqual({ order: null })
  await stranger.close()

  // Второй заказ оформляется, как обычно.
  await page.goto('/cart')
  await fillPerson(page, person)
  await pick(page, 'kaspi')
  await send(page)
  await expect(title(page)).toHaveText('Заказ принят')
  await request.post('/api/users/login', { data: ADMIN })
  const found = await request.get(
    `/api/orders?where[buyer.email][equals]=${encodeURIComponent(person.email)}&depth=0`,
  )
  expect(((await found.json()) as { docs: unknown[] }).docs).toHaveLength(2)
})

test('такая же заявка: подсказка и страница заявки', async ({ page, person }) => {
  await putInCart(page, COURSES.noDate)
  await fillPerson(page, person)
  await send(page)
  await expect(title(page)).toHaveText('Заявка принята')
  await page.reload()
  await expect(title(page)).toHaveText('Заявка принята')
  await putInCart(page, COURSES.noDate)
  await fillPerson(page, person)
  await expect(hint(page)).toContainText('Вы уже оставили заявку на этот курс')
  await hint(page).getByRole('link', { name: 'Посмотреть заявку' }).click()
  await expect(title(page)).toHaveText('Ваша заявка')
  const main = page.locator('main')
  await expect(main).toContainText('Менеджер подберёт ближайшую группу и позвонит')
  await expect(main).not.toContainText(/₸|Оплата\sкартой/)
})

test('Kaspi в кабинете: тот же день и час, что назвала корзина; такой же заказ — в «Мои заказы»', async ({
  page,
  person,
}) => {
  test.setTimeout(120_000)
  await orderByKaspi(page, person)
  const said = (await plain(page, 'main')).match(/на\sваш\sномер\s(.+?)\s—\sоплатите/)?.[1]
  if (!said) throw new Error('Корзина не назвала день счёта')
  await letterTo(person.email, /^Заказ\sпринят/)
  await register(page, person)
  await open(page, '/cabinet/orders')
  const main = page.locator('main')
  await expect(main).toContainText('Счёт придёт в Kaspi.kz на номер +7 (701)')
  await expect(main).toContainText(said)
  await expect(main).not.toContainText('Менеджер свяжется с вами по оплате')
  // Вошедшему подсказка видна и без номеров в браузере.
  await page.evaluate(() => localStorage.removeItem('lp.orders.v1'))
  await putInCart(page, COURSES.revit)
  await expect(hint(page).getByRole('link')).toHaveAttribute('href', '/cabinet/orders')
})

test('главная: приглашение на прошедший старт ушло, в «Новостях» осталось', async ({
  page,
  request,
}, info) => {
  await request.post('/api/users/login', { data: ADMIN })
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000)
  const day = (date: Date) =>
    new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'long',
      timeZone: 'Asia/Almaty',
    }).format(date)
  const ids: number[] = []
  const add = async (name: string, data: Record<string, unknown>) => {
    const heading = `${name} ${info.project.name}`
    const reply = await request.post('/api/publications', {
      headers: { origin: SITE_URL },
      data: { title: heading, kind: 'news', status: 'published', ...data },
    })
    expect(reply.status(), await reply.text()).toBe(201)
    ids.push(((await reply.json()) as { doc: { id: number } }).doc.id)
    return heading
  }
  try {
    const gone = await add('Старт прошёл', {
      publishedAt: ago(3).toISOString(),
      body: `Группа стартует ${day(ago(1))}. Следующая — ${day(ago(-20))}.`,
    })
    const kept = await add('Старт впереди', {
      publishedAt: ago(2).toISOString(),
      body: `Группа стартует ${day(ago(-5))}.`,
    })
    const manual = await add('Срок вписан', {
      publishedAt: ago(2).toISOString(),
      homeUntil: ago(1).toISOString(),
      body: 'Новость без дат в тексте.',
    })
    await open(page, '/')
    const news = page.locator('main section', { hasText: 'Новости' })
    await expect(news).toContainText(kept)
    await expect(news).not.toContainText(gone)
    await expect(news).not.toContainText(manual)
    await open(page, '/news')
    for (const heading of [gone, kept, manual])
      await expect(page.locator('main')).toContainText(heading)
  } finally {
    for (const id of ids)
      await request.delete(`/api/publications/${id}`, { headers: { origin: SITE_URL } })
  }
})

test('админка: контакты клиента первыми, суммы с пробелами, «группа» вместо «запуска»', async ({
  page,
  person,
  request,
}, info) => {
  test.skip(info.project.name !== '1440', 'Админка — на компьютере')
  test.setTimeout(120_000)
  await orderByKaspi(page, person)
  await request.post('/api/users/login', { data: ADMIN })
  const { docs } = (await (
    await request.get(
      `/api/orders?where[buyer.email][equals]=${encodeURIComponent(person.email)}&depth=0`,
    )
  ).json()) as { docs: { id: number; total: number }[] }
  const [doc] = docs
  if (!doc) throw new Error('Заказа нет')
  const total = new Intl.NumberFormat('ru-RU').format(doc.total)

  await page.goto('/admin/login')
  await page.locator('input[name="email"]').fill(ADMIN.email)
  await page.locator('input[name="password"]').fill(ADMIN.password)
  await page.locator('button[type="submit"]').click()
  await expect(page).not.toHaveURL(/login/)

  await page.goto(`/admin/collections/orders/${doc.id}`)
  const phone = page.locator('#field-buyer__phone')
  await expect(phone).toBeVisible()
  await expect(page.locator('#field-buyer__bin')).toHaveCount(0)
  await expect(page.locator('#field-total')).toHaveValue(total)
  await expect(page.locator('#field-total')).toBeDisabled()
  const money = page.getByRole('region', { name: 'Оплата заказа' })
  await expect(money).toBeVisible()
  expect((await phone.boundingBox())?.y ?? 0).toBeLessThan((await money.boundingBox())?.y ?? 0)
  const form = page.locator('main, .collection-edit').first()
  await expect(form).not.toContainText(/апуск|нет\sличного\sкабинета/)

  await page.goto('/admin/collections/orders')
  await expect(page.locator('table')).toContainText(total)
  await expect(page.locator('body')).not.toContainText('«Сервис»')
  for (const path of ['launches', 'study-groups']) {
    await page.goto(`/admin/collections/${path}`)
    await expect(page.locator('h1').first()).toHaveText(
      path === 'launches' ? 'Даты групп' : 'Группы и записи',
    )
    await expect(page.locator('body')).not.toContainText(/Label|апуск/)
  }
})

test.describe('1200 с полосой прокрутки Windows (1185)', () => {
  test.use({ viewport: { width: 1185, height: 800 } })
  test('бронь двух курсов, итог и прежний заказ помещаются', async ({ page, person }, info) => {
    test.skip(info.project.name !== '1440', 'Ширина задана — одного раза достаточно')
    await orderByKaspi(page, person)
    await noSideScroll(page)
    await page.reload()
    await expect(title(page)).toHaveText('Заказ принят')
    await noSideScroll(page)
    await putInCart(page, COURSES.revit)
    await putInCart(page, COURSES.autocad)
    await fillPerson(page, person)
    await page.locator('input[name="payMode"]').last().check()
    await expect(hint(page)).toContainText(`курс «`)
    await noSideScroll(page)
    await hint(page).getByRole('link').click()
    await expect(title(page)).toHaveText('Ваш заказ')
    await noSideScroll(page)
    await open(page, '/')
  })
})
