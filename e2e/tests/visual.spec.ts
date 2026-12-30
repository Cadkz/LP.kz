import type { Locator } from '@playwright/test'
import { COURSES, expect, noSideScroll, open, putInCart, test } from './stand'

/** Визуальный аудит 30.12.2026 (docs/AUDIT-VISUAL.md): раскладка карточек, таблиц и календаря. */

async function box(target: Locator) {
  const found = await target.boundingBox()
  if (!found) throw new Error('Блока нет на экране')
  return found
}

test('каталог на телефоне: старт и цена — под миниатюрой, во всю ширину карточки', async ({
  page,
}, info) => {
  test.skip(info.project.name !== '390', 'Строка с миниатюрой — только на телефоне')
  await open(page, '/courses')
  const card = page.locator('main a:has(h3)').first()
  const [image, start, whole] = await Promise.all([
    box(card.locator('img')),
    box(card.getByText('Ближайший старт')),
    box(card),
  ])
  expect(start.y).toBeGreaterThan(image.y + 70)
  expect(start.x - whole.x).toBeLessThan(24)
  await noSideScroll(page)
})

test('расписание на телефоне: время — под листком даты', async ({ page }, info) => {
  test.skip(info.project.name !== '390', 'На компьютере время рядом с датой')
  await open(page, '/schedule')
  const row = page.locator('main li[id^="g-"]').first()
  const [time, whole] = await Promise.all([box(row.getByText(/18:30/)), box(row)])
  expect(time.x - whole.x).toBeLessThan(24)
})

test('календарь: недели одной высоты', async ({ page }, info) => {
  test.skip(info.project.name !== '1440', 'Сетка с курсами — от 1200 px')
  await open(page, '/schedule?view=calendar')
  const heights = await page
    .locator('main ol > li')
    .evaluateAll((cells) => cells.map((cell) => Math.round(cell.getBoundingClientRect().height)))
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1)
})

test('таблица экзаменов на телефоне не листается вбок', async ({ page }, info) => {
  test.skip(info.project.name !== '390', 'На компьютере — обычная таблица')
  await open(page, '/certification')
  const table = page.getByRole('region', { name: /Таблица/ }).first()
  await expect(table).toContainText('Revit')
  const extra = await table.evaluate((frame) => frame.scrollWidth - frame.clientWidth)
  expect(extra).toBeLessThanOrEqual(0)
})

test('контакты: карта не наезжает на «Задать вопрос»', async ({ page }) => {
  await open(page, '/contacts')
  const [map, ask] = await Promise.all([
    box(page.getByTitle(/на\sкарте/)),
    box(page.getByRole('heading', { name: 'Задать вопрос' })),
  ])
  expect(ask.y - (map.y + map.height)).toBeGreaterThanOrEqual(40)
})

test('шапка ровно на 1200 px: телефоны не выходят за рамку', async ({ page }, info) => {
  test.skip(info.project.name !== '1440', 'Ширину задаём сами')
  await page.setViewportSize({ width: 1200, height: 800 })
  await open(page, '/')
  const phones = page.getByRole('region', { name: 'Адрес и телефоны' }).getByRole('link')
  const last = await box(phones.filter({ visible: true }).last())
  expect(last.x + last.width).toBeLessThanOrEqual(1200 - 32 + 1)
})

test('корзина на телефоне: названию — вся ширина, способы оплаты — друг под другом', async ({
  page,
}, info) => {
  test.skip(info.project.name !== '390', 'На компьютере — плашки в ряд')
  await putInCart(page, COURSES.autocad)
  const card = page.locator('main article').first()
  const [title, remove] = await Promise.all([
    box(card.getByRole('heading')),
    box(card.getByRole('button', { name: 'Убрать' })),
  ])
  expect(remove.y).toBeGreaterThan(title.y + title.height)
  const options = page.locator('label:has(input[name="payMode"])')
  const [full, booking] = await Promise.all([box(options.nth(0)), box(options.nth(1))])
  expect(booking.y).toBeGreaterThan(full.y + full.height)
  await noSideScroll(page)
})

test('главная: заголовок первого экрана на компьютере — в две строки', async ({ page }, info) => {
  test.skip(info.project.name !== '1440', 'На телефоне строк больше')
  for (const width of [1440, 1200, 1185, 960]) {
    await page.setViewportSize({ width, height: 900 })
    await open(page, '/')
    const title = page.getByRole('heading', { level: 1 })
    const { height, line } = await title.evaluate((node) => ({
      height: node.getBoundingClientRect().height,
      line: Number.parseFloat(getComputedStyle(node).lineHeight),
    }))
    expect(Math.round(height / line)).toBe(2)
  }
})

test('тёмная тема: белый логотип в шапке, рамка поля светлее рамки карточки', async ({ page }) => {
  await open(page, '/contacts')
  const logo = page.locator('header a[aria-label*="на главную"] img').filter({ visible: true })
  await expect(logo).toHaveCount(1)
  await expect(logo).toHaveAttribute('src', /lp-logo-red/)
  const field = page.locator('main form input').filter({ visible: true }).first()
  const border = () => field.evaluate((node) => getComputedStyle(node).borderTopColor)
  const light = await border()
  await page.getByRole('button', { name: 'Включить тёмную тему' }).click()
  await expect(logo).toHaveAttribute('src', /lp-logo-white/)
  await expect(logo).toHaveCount(1)
  await expect.poll(border).toBe('rgba(255, 255, 255, 0.28)')
  expect(light).not.toBe('rgba(255, 255, 255, 0.28)')
})
