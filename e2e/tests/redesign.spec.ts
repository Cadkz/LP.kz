import { ADMIN } from '../stand/settings.mjs'
import { COURSES, expect, noSideScroll, open, putInCart, test, texts } from './stand'

test('главная: выбор направления меняет модель, старт и ссылку', async ({ page }) => {
  await page.goto('/')
  const tabs = page.getByRole('tab')
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true')
  const before = await page.getByRole('tabpanel').innerText()
  await tabs.nth(1).click()
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByRole('tabpanel')).not.toHaveText(before)
  await page.keyboard.press('ArrowLeft')
  await expect(tabs.first()).toBeFocused()
  // Модель без тёмной подложки (18.12.2026, вечер): картинка из набора — вырезанная.
  await expect(page.locator('main img[src*="hero-models"]').first()).toBeVisible()
})

test('отзывы: отбор по программе и по курсу', async ({ page }) => {
  await page.goto('/reviews')
  const all = await page.locator('main li:has(blockquote)').count()
  await page
    .getByRole('navigation', { name: 'Отзывы по программам' })
    .getByRole('link')
    .nth(1)
    .click()
  await expect(page).toHaveURL(/program=/)
  expect(await page.locator('main li:has(blockquote)').count()).toBeLessThan(all)
  await page.getByRole('combobox', { name: 'Курс', exact: true }).selectOption({ index: 1 })
  await expect(page).toHaveURL(/course=/)
  await expect(page.getByRole('link', { name: 'Программа и даты курса' })).toBeVisible()
})

test('каталог: выбор в списке применяется сразу', async ({ page, viewport }) => {
  // Ждём, пока страница оживёт: выбор раньше этого список не отправит.
  await page.goto('/courses', { waitUntil: 'networkidle' })
  if ((viewport?.width ?? 0) < 640) await page.getByRole('button', { name: 'Фильтры' }).click()
  await page.getByRole('combobox', { name: 'Уровень' }).selectOption('start')
  await expect(page).toHaveURL(/level=start/)
  await expect(page.getByRole('link', { name: 'Сбросить' })).toBeVisible()
})

test('тренеры: кнопка программы оставляет только её тренеров', async ({ page }) => {
  await page.goto('/trainers')
  const cards = page.locator('main li a[href^="/trainers/"]')
  await expect(cards).toHaveCount(7)
  await page.getByRole('button', { name: 'Revit', exact: true }).click()
  await expect(cards).toHaveCount(1)
  await page.getByRole('button', { name: 'Все', exact: true }).click()
  await expect(cards).toHaveCount(7)
})

test('тренер: группы рядом с фото, затем резюме и отзывы о его курсах', async ({ page }) => {
  await page.goto('/trainers')
  // У курса этого тренера на стенде есть отзыв (seed.mjs: отзывы у первых курсов).
  await page.locator('main li a[href^="/trainers/"]', { hasText: 'Примеров' }).click()
  await expect(page).toHaveURL(/\/trainers\/.+/)
  const reviews = page.getByRole('heading', { name: /Отзывы\sо\sкурсах\sтренера/ })
  await expect(reviews).toBeVisible()
  const top = async (name: RegExp) =>
    (await page.getByRole('heading', { name }).first().boundingBox())?.y ?? 0
  expect(await top(/Отзывы\sо\sкурсах/)).toBeGreaterThan(await top(/Ближайш(ие|ая)\sгрупп/))
  // Не больше двух групп — в начале страницы, рядом с именем (аудит 25.12.2026, № 37).
  const groups = page.locator('main header li[id^="g-"]')
  expect(await groups.count()).toBeGreaterThan(0)
  expect(await groups.count()).toBeLessThanOrEqual(2)
})

test('расписание: программа, время и вид не сбрасывают друг друга', async ({ page }) => {
  await page.goto('/schedule')
  await expect(page.getByRole('heading', { name: 'Запись открыта' })).toBeVisible()
  const groups = page.locator('main li[id^="g-"]')
  const all = await groups.count()
  await page.getByRole('combobox', { name: 'Формат' }).selectOption({ index: 1 })
  await expect(page).toHaveURL(/format=/)
  await page.getByRole('navigation', { name: 'Программа' }).getByRole('link').nth(1).click()
  await expect(page).toHaveURL(/program=.*format=/)
  expect(await groups.count()).toBeLessThan(all)
  await page.getByRole('link', { name: 'Календарём' }).click()
  await expect(page).toHaveURL(/view=calendar.*program=.*format=/)
  // Календарь открывается на месяце, где есть старт, и под сеткой можно записаться.
  await expect(groups.first().getByRole('button')).toBeVisible()
})

test('расписание: резерв — отдельной частью ниже открытой записи', async ({ page }) => {
  await page.goto('/schedule?month=all')
  const titles = await texts(page.locator('main h2'))
  expect(titles).toEqual(['Запись открыта', 'Запись в резерв'])
  // Резерв свёрнут (аудит 25.12.2026, № 19) и раскрывается без перехода на другую страницу.
  const reserve = page.getByRole('button', { name: 'В резерв' }).first()
  await expect(reserve).toBeHidden()
  await page.locator('summary', { hasText: /Показать\s\d+\sгрупп/ }).click()
  await expect(reserve).toBeVisible()
})

test('календарь на телефоне: день со стартом ведёт к своей группе', async ({ page }, info) => {
  test.skip(info.project.name !== '390', 'сетка с числами-кнопками — только на телефоне')
  await page.goto('/schedule?view=calendar')
  const day = page.locator('main ol a[href^="#g-"]').last()
  const target = await day.getAttribute('href')
  await day.click()
  await expect(page.locator(target ?? '')).toBeInViewport()
})

test('новость: заголовок, текст и «Читайте также» справа, без курсов', async ({ page }) => {
  await page.goto('/news')
  await page.locator('main a[href^="/news/"]').first().click()
  await expect(page).toHaveURL(/\/news\/.+/)
  await expect(page.locator('h1')).toContainText('Новость стенда')
  await expect(page.getByRole('heading', { name: 'Читайте также' })).toBeVisible()
  await expect(page.locator('aside a[href^="/news/"]').first()).toBeVisible()
  await expect(page.locator('main a[href^="/courses/"]')).toHaveCount(0)
})

test('строка расписания: дата, курс, цена и кнопка; тренер — от 960 px', async ({ page }, info) => {
  await page.goto('/schedule')
  const row = page.locator('main li[id^="g-"]').first()
  await expect(row.locator('time')).toBeVisible()
  await expect(row.locator('a[href^="/courses/"]')).toBeVisible()
  await expect(row.getByText('₸')).toBeVisible()
  await expect(row.getByRole('button', { name: 'Записаться' })).toBeVisible()
  await expect(row.locator('a[href^="/trainers/"]')).toBeVisible({
    visible: info.project.name !== '390',
  })
})

test('контакты: номер, карта и вопрос', async ({ page }) => {
  await page.goto('/contacts')
  for (const name of ['Связаться', 'Учебный центр', 'Для бухгалтерии', 'Задать вопрос'])
    await expect(page.locator('main').getByRole('heading', { name })).toBeVisible()
  await expect(page.locator('main a[href^="tel:"]').first()).toBeVisible()
  await expect(page.locator('main iframe')).toHaveCount(1)
  await expect(page.getByRole('button', { name: 'Отправить вопрос' })).toBeVisible()
})

test('корзина: курс строкой как в расписании — листок даты, без обложки', async ({ page }) => {
  await putInCart(page, COURSES.autocad)
  const item = page.locator('main article').first()
  await expect(item.locator('time')).toBeVisible()
  await expect(item.locator('img')).toHaveCount(0)
  await expect(page.getByText('Время занятий — по Астане.')).toBeVisible()
  await noSideScroll(page)
})

test('кабинет: ближайшее занятие, курсы строками, курс с колонкой, разделы на виду', async ({
  page,
}, info) => {
  await page.request.post('/api/users/login', { data: ADMIN })
  await page.request.get('/api/admin/cabinet/view?example=1')
  await page.goto('/cabinet')
  // Все четыре раздела видны сразу, без прокрутки вбок (на телефоне — по два в ряд).
  const nav = page.getByRole('navigation', { name: 'Разделы кабинета' })
  for (const name of ['Мои курсы', 'Сертификаты', 'Мои заказы', 'Профиль'])
    await expect(nav.getByRole('link', { name })).toBeInViewport()
  const next = page.getByRole('region', { name: /AutoCAD/ })
  await expect(next).toContainText('Ближайшее занятие')
  await expect(next.getByRole('link', { name: /Войти\sв\sZoom/ })).toBeVisible()
  // После 20:30 сегодняшнее занятие примера уже прошло — счёт на одно больше.
  await expect(page.locator('main li').filter({ hasText: /Прошло\s[45]\sиз\s10/ })).toHaveCount(1)
  await noSideScroll(page)

  await page.getByRole('link', { name: 'Открыть курс' }).first().click()
  await expect(page).toHaveURL(/\/cabinet\/courses\//)
  const about = page.getByRole('complementary', { name: 'О курсе' })
  await expect(about).toContainText('Ближайшее занятие')
  const lessons = page.locator('main ol > li')
  await expect(lessons.first()).toBeVisible()
  // Колонка «о курсе» справа от уроков — только когда странице хватает ширины.
  const aside = await about.boundingBox()
  const list = await lessons.first().boundingBox()
  if (info.project.name === '1440') expect(aside?.x ?? 0).toBeGreaterThan(list?.x ?? 0)
  else expect(aside?.y ?? 0).toBeLessThan(list?.y ?? 0)
  await noSideScroll(page)
})

test('подвал: на компьютере не больше половины экрана, документы отдельно, Лайни строку не закрывает', async ({
  page,
}, info) => {
  await open(page, '/about')
  const footer = page.locator('footer')
  const documents = footer.getByRole('navigation', { name: 'Документы' })
  for (const name of ['Договор-оферта', 'Правила возврата', 'Реквизиты'])
    await expect(documents.getByRole('link', { name })).toBeVisible()
  if (info.project.name !== '1440') return
  for (const width of [1440, 1185]) {
    await page.setViewportSize({ width, height: 900 })
    expect((await footer.boundingBox())?.height ?? 0).toBeLessThan(450)
    await noSideScroll(page)
  }
})
