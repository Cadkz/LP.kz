import { expect, test } from './stand'

/**
 * Медленный телефон: человек заполнил форму и нажал кнопку, пока скрипты страницы ещё грузятся.
 * Введённое не должно попасть в адрес страницы и пропасть.
 */
test('кнопка нажата до загрузки скриптов: данные остаются в форме', async ({ page, person }) => {
  let release = () => undefined as unknown
  const loaded = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/_next/static/**/*.js', async (route) => {
    await loaded
    await route.continue()
  })
  await page.goto('/request?kind=question', { waitUntil: 'commit' })
  await page.locator('#name').fill(person.name)
  await page.locator('#phone').fill(person.phone)
  const send = page.getByRole('button', { name: 'Отправить вопрос' })
  await send.click()
  await page.waitForTimeout(500)
  expect(new URL(page.url()).search).toBe('?kind=question')
  await expect(page.locator('#name')).toHaveValue(person.name)

  // Скрипты догрузились — то же нажатие работает: сайт проверяет форму.
  release()
  await expect(async () => {
    await send.click()
    await expect(page.getByRole('alert').first()).toBeVisible({ timeout: 1000 })
  }).toPass()
  await expect(page.locator('#name')).toHaveValue(person.name)
  expect(new URL(page.url()).search).toBe('?kind=question')
})
