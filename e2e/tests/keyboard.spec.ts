import { COURSES, expect, open, putInCart, test } from './stand'

/** Элемент в фокусе виден целиком: в пределах экрана и ничем не накрыт. */
const focusState = () => {
  const element = document.activeElement
  if (!element || element === document.body || element.tagName === 'IFRAME') return 'конец'
  const box = element.getBoundingClientRect()
  const name = `${element.tagName} ${(element.getAttribute('aria-label') || element.textContent || element.getAttribute('name') || '').trim().slice(0, 40)}`
  if (box.bottom <= 0 || box.top >= innerHeight) return `за экраном: ${name}`
  const top = document.elementFromPoint(box.x + box.width / 2, box.y + Math.min(box.height / 2, 20))
  return top && !element.contains(top) && !top.contains(element) ? `накрыт: ${name}` : 'виден'
}

for (const path of ['/', '/courses', `/courses/${COURSES.autocad.slug}`, '/schedule', '/contacts'])
  test(`клавиша Tab: всё, куда приходит фокус, видно — ${path}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await open(page, path)
    const hidden: string[] = []
    for (let i = 0; i < 50; i++) {
      await page.keyboard.press('Tab')
      const state = await page.evaluate(focusState)
      if (state === 'конец') break
      if (state !== 'виден') hidden.push(state)
    }
    expect(hidden).toEqual([])
  })

test('клавиша Tab в корзине: поля не прячутся под полосой с суммой', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await putInCart(page, COURSES.autocad)
  await page.locator('input[name="buyer.name"]').focus()
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    expect(await page.evaluate(focusState)).toBe('виден')
  }
})

test('первый Tab ведёт к содержанию мимо меню', async ({ page }) => {
  await open(page, '/courses')
  await page.keyboard.press('Tab')
  const skip = page.getByRole('link', { name: 'Перейти к содержанию' })
  await expect(skip).toBeFocused()
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('main')))).toBe(true)
})

test('меню на телефоне: открывается и закрывается с клавиатуры', async ({ page }, info) => {
  test.skip(info.project.name !== '390', 'меню-панель есть только на телефоне')
  await open(page, '/')
  const button = page.getByRole('button', { name: /меню/i }).first()
  await button.focus()
  await page.keyboard.press('Enter')
  const panel = page.getByRole('dialog')
  await expect(panel).toBeVisible()
  // Фокус ходит только внутри панели.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab')
    expect(
      await page.evaluate(() =>
        Boolean(
          document.activeElement === document.body ||
            document.activeElement?.closest('dialog, [role="dialog"]'),
        ),
      ),
    ).toBe(true)
  }
  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(button).toBeFocused()
})
