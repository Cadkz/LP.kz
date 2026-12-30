import { ADMIN } from '../stand/settings.mjs'
import {
  COURSES,
  expect,
  fillPerson,
  letterTo,
  noSideScroll,
  open,
  pressUntil,
  putInCart,
  submitButton,
  test,
  useBank,
} from './stand'

test('бронь картой, остаток картой из кабинета, бонусы на следующий заказ', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(120_000)
  await useBank(page)
  await putInCart(page, COURSES.autocad)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="card"]').check()
  await page.locator('input[name="payMode"]').last().check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/pay\/.+back=ok/, { timeout: 20_000 })
  await expect(page.locator('main')).toContainText('Оплачено 20')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Место забронировано')
  await expect(page.locator('main')).toContainText('Остаток к оплате')
  await expect(page.locator('main')).not.toContainText('СТ-1')
  await noSideScroll(page)
  expect((await letterTo(person.email, /^Место\sзабронировано/)).text).toContain('/cabinet')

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
    await page.locator('#password').fill('Весна в Астане 2027')
    await page.locator('input[name="consent"]').check()
    await page.getByRole('button', { name: 'Открыть кабинет' }).click()
    await expect(page.locator('main')).toContainText('Мои курсы', { timeout: 3000 })
  }).toPass({ timeout: 20_000 })

  // Бронь: курс виден, ссылка на занятие и записи закрыты, рядом — оплата остатка.
  await expect(page.locator('main')).toContainText('Место забронировано')
  await page.getByRole('link', { name: 'Открыть курс' }).first().click()
  await expect(page.locator('main')).toContainText('После полной оплаты здесь откроются')
  await noSideScroll(page)

  // Остаток — из «Моих заказов» той же страницей банка.
  await open(page, '/cabinet/orders')
  await expect(page.locator('main')).toContainText('Оплачен частично')
  await expect(page.locator('main h2').filter({ hasText: COURSES.autocad.title })).toBeVisible()
  await expect(page.locator('main')).not.toContainText('СТ-1')
  await page.getByRole('link', { name: /Оплатить\sкартой/ }).click()
  await expect(page.locator('main')).toContainText('Остаток к оплате')
  await page.getByRole('button', { name: /Оплатить\sкартой/ }).click()
  await expect(page).toHaveURL(/\/pay\/.+back=ok/, { timeout: 20_000 })
  await expect(page.locator('main')).toContainText('Заказ оплачен полностью')
  await expect(page.getByRole('button', { name: /Оплатить/ })).toHaveCount(0)
  await letterTo(person.email, /^Вы\sзаписаны/)
  await open(page, '/cabinet/orders')
  await expect(page.locator('main')).toContainText('Оплачен полностью')
  const balance = async () => {
    await open(page, '/cabinet/orders')
    const text = (await page.locator('#bonus').textContent()) ?? ''
    return Number(text.replace(/\D/g, ''))
  }
  const before = await balance()
  expect(before).toBeGreaterThan(5000)

  // Второй заказ через Kaspi: менеджер списывает часть бонусов, потом отменяет.
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="kaspi"]').check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заказ принят')
  await request.post('/api/users/login', { data: ADMIN })
  const found = (await (
    await request.get(
      `/api/orders?where[buyer.email][equals]=${encodeURIComponent(person.email)}&sort=-createdAt&depth=0`,
    )
  ).json()) as { docs: { id: number }[] }
  const orderId = found.docs[0]?.id
  type Reply = {
    error?: string
    money: { bonusBalance: number; history: { markId: number | null }[] }
  }
  const act = async (data: Record<string, unknown>) => {
    const reply = await request.post('/api/admin/order-money', {
      data: { orderId, ...data },
      headers: { origin: new URL(page.url()).origin },
    })
    return { status: reply.status(), body: (await reply.json()) as Reply }
  }
  expect((await act({ action: 'view' })).body.money.bonusBalance).toBe(before)
  const mark = (amount: number) =>
    act({
      action: 'mark',
      key: crypto.randomUUID(),
      what: 'other',
      amount,
      method: 'bonus',
      seen: 0,
    })
  const tooMuch = await mark(before + 1)
  expect(tooMuch.status).toBe(409)
  expect(tooMuch.body.error).toContain('У клиента только')
  const done = await mark(5000)
  expect(done.status).toBe(200)
  expect((await letterTo(person.email, /^Место\sзабронировано.*Revit/)).text).toContain(
    'Списано бонусами',
  )
  expect(await balance()).toBe(before - 5000)
  const markId = done.body.money.history.find((line) => line.markId)?.markId
  expect(
    (await act({ action: 'cancel', markId, kind: 'mistake', reason: 'проверка стенда' })).status,
  ).toBe(200)
  expect(await balance()).toBe(before)
})
