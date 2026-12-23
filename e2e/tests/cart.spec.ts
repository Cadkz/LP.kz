import {
  COURSES,
  expect,
  fillPerson,
  letterTo,
  noSideScroll,
  putInCart,
  submitButton,
  test,
  useBank,
} from './stand'

test('пустая форма заказа: ошибки видны, заказ не создан', async ({ page }) => {
  await putInCart(page, COURSES.autocad)
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.locator('input[name="buyer.name"]')).toHaveAttribute('aria-invalid', 'true')
  await expect(page.locator('input[name="buyer.name"]')).toBeFocused()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Оформление заказа')
  await noSideScroll(page)
})

test('корзина: второй курс, удаление, остаётся после перезагрузки', async ({ page }) => {
  await putInCart(page, COURSES.autocad)
  await putInCart(page, COURSES.revit)
  await page.reload()
  await expect(page.getByText(COURSES.autocad.title).first()).toBeVisible()
  await expect(page.getByText(COURSES.revit.title).first()).toBeVisible()
  await page
    .getByRole('button', { name: /убрать|удалить/i })
    .first()
    .click()
  await expect(page.locator(`main a[href="/courses/${COURSES.autocad.slug}"]`)).toHaveCount(0)
  await expect(page.getByText(COURSES.revit.title).first()).toBeVisible()
})

test('физлицо платит картой: заказ, банк, «оплачено», письма', async ({ page, person }) => {
  await useBank(page)
  await putInCart(page, COURSES.autocad)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="card"]').check()
  await page.locator('input[name="payMode"]').first().check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  // Итог показывает страница заказа: «оплачено» — только после ответа банка серверу.
  await expect(page).toHaveURL(/\/pay\/.+back=ok/, { timeout: 20_000 })
  await expect(page.locator('main')).toContainText('Банк подтвердил платёж')
  await letterTo(person.email, /заказ/i)
  expect((await letterTo(person.email, /^Вы записаны/)).text).toContain(COURSES.autocad.title)
})

test('банк сообщил другую сумму: заказ не считается оплаченным', async ({ page, person }) => {
  await useBank(page, { amount: 10 })
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="card"]').check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/pay\/.+back=ok/, { timeout: 20_000 })
  await expect(page.locator('main')).toContainText('Проверяем платёж вместе с банком')
  await expect(page.locator('main')).not.toContainText('Банк подтвердил платёж')
})

test('физлицо вернулось из банка без оплаты: можно заплатить ещё раз', async ({ page, person }) => {
  await useBank(page, { pays: false })
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="card"]').check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/pay\/.+back=fail/, { timeout: 20_000 })
  await expect(page.getByRole('button', { name: /Оплатить|Забронировать/ })).toBeVisible()
})

test('физлицо через Kaspi: заказ принят, письмо пришло', async ({ page, person }) => {
  await putInCart(page, COURSES.revit)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="kaspi"]').check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заказ принят')
  await expect(page.locator('main')).toContainText('Менеджер выставит счёт в Kaspi.kz')
  const letter = await letterTo(person.email, /заказ/i)
  expect(letter.text).toContain(COURSES.revit.title)
})

test('организация: БИН, слушатель, счёт PDF на странице и в письме', async ({ page, person }) => {
  await putInCart(page, COURSES.autocad)
  await page.getByText('Организация', { exact: true }).click()
  await page.locator('input[name="buyer.company"]').fill('ТОО «Выдуманная компания»')
  await page.locator('input[name="buyer.bin"]').fill('123')
  await page.locator('input[name="buyer.address"]').fill('г. Астана, ул. Выдуманная, 1')
  await fillPerson(page, person)
  for (const [field, value] of [
    ['name', 'Примерова Анна'],
    ['phone', '+7 701 000-00-01'],
    ['email', `listener-${person.email}`],
  ])
    await page
      .locator(`input[name$=".${field}"]:not([name^="buyer."])`)
      .first()
      .fill(value ?? '')
  await page.locator('input[name="payment"][value="invoice"]').check()
  await page.locator('input[name="consent"]').check()
  const submit = submitButton(page).filter({ visible: true }).first()
  await submit.click()
  await expect(page.locator('input[name="buyer.bin"]')).toHaveAttribute('aria-invalid', 'true')
  await page.locator('input[name="buyer.bin"]').fill('999940999999')
  await submit.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заказ принят')
  const link = page.locator('main a[href*="/api/order/invoice"]').first()
  const invoice = await page.request.get((await link.getAttribute('href')) ?? '')
  expect(invoice.status()).toBe(200)
  expect((await invoice.body()).subarray(0, 5).toString()).toBe('%PDF-')
  const letter = await letterTo(person.email, /заказ/i)
  expect(letter.files).toBeGreaterThan(0)
})

test('курс без даты: заявка без оплаты', async ({ page, person }) => {
  await putInCart(page, COURSES.noDate)
  await expect(page.locator('input[name="payment"]')).toHaveCount(0)
  await fillPerson(page, person)
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.locator('main')).toContainText('Платить сейчас ничего не нужно')
})

test('чужой ключ не открывает заказ и счёт', async ({ page }) => {
  expect((await page.goto('/pay/LP-000000-0000?key=net'))?.status()).toBe(404)
  const invoice = await page.request.get('/api/order/invoice?number=LP-000000-0000&key=net')
  expect(invoice.status()).toBe(404)
})
