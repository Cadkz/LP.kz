import { COURSES, expect, open, pressUntil, test } from './stand'

test('заявка с вопросом: ошибки у пустой формы, потом принята', async ({ page, person }) => {
  await open(page, '/request?kind=question')
  const send = page.getByRole('button', { name: 'Отправить вопрос' })
  await pressUntil(
    () => send.click(),
    () => expect(page.locator('#name')).toHaveAttribute('aria-invalid', 'true', { timeout: 1000 }),
  )
  await page.locator('#name').fill(person.name)
  await page.locator('#phone').fill(person.phone)
  await page.locator('#comment').fill('Выдуманный вопрос для автопроверки')
  await page.locator('input[name="consent"]').check()
  await send.click()
  await expect(page.locator('main')).toContainText(/Заявка\sпринята[\s\S]*Номер\sзаявки:\s/)
  await expect(page.locator('main')).toContainText('менеджерам пока не передаётся')
})

test('обучение сотрудников по курсу: заявка принята', async ({ page, person }) => {
  await open(page, `/request?kind=corporate&course=${COURSES.revit.slug}`)
  await page.locator('#name').fill(person.name)
  await page.locator('#phone').fill(person.phone)
  await page.locator('#company').fill('ТОО «Выдуманная компания»')
  await page.locator('input[name="consent"]').check()
  await page.waitForLoadState('networkidle')
  await page.getByRole('button', { name: 'Отправить заявку' }).click()
  await expect(page.locator('main')).toContainText(/Заявка\sпринята[\s\S]*Номер\sзаявки:\s/)
})
