import { COURSES, expect, noSideScroll, open, putInCart, test } from './stand'

// UX-аудит 25.12.2026, пачка 1: сайт обещает только то, что есть.

test('главная: выбор по профессии ведёт в каталог этой профессии', async ({ page }) => {
  await open(page, '/')
  await page.getByRole('link', { name: /^Конструктор/ }).click()
  await expect(page).toHaveURL(/\/courses\?who=konstruktor$/)
  await expect(page.locator('h1')).toHaveText('Курсы для конструктора')
  await expect(page.locator('main select[name="who"]')).toHaveValue('konstruktor')
  await expect(page.locator('main a[href^="/courses/stend-"]').first()).toBeVisible()
})

for (const [query, answer] of [
  ['конструктор', 'Курсы для конструктора'],
  ['очно', 'Очное обучение'],
  ['сертификат', 'Сертификаты и экзамены Autodesk'],
  ['рассрочка', 'Рассрочка Kaspi'],
])
  test(`поиск понимает слово «${query}»`, async ({ page }) => {
    await open(page, `/search?q=${encodeURIComponent(query)}`)
    await expect(page.locator('main').getByRole('link', { name: answer }).first()).toBeVisible()
    await expect(page.locator('main a[href^="/courses/stend-"]').first()).toBeVisible()
    const reply = await page.request.get(`/api/search?q=${encodeURIComponent(query)}`)
    const found = await reply.json()
    expect(found.answers.length).toBeGreaterThan(0)
    expect(found.courses.length).toBeGreaterThan(0)
  })

test('курс без даты: ближайшая группа по той же программе и цена «от»', async ({ page }) => {
  await open(page, `/courses/${COURSES.noDate.slug}`)
  const link = page.locator('#course-buy a', { hasText: 'Похожий курс уже с датой' })
  await expect(link).toContainText(/от\s\d/)
  await link.click()
  await expect(page).toHaveURL(/\/courses\/stend-(?!no-date)/)
  await expect(page.locator('main')).toContainText('Ближайшая группа')
})

test('программа сплошным текстом: разделы карточками, заголовок один, дат нет — так и сказано', async ({
  page,
}) => {
  await open(page, `/courses/${COURSES.noDate.slug}`)
  const program = page.locator('#program')
  await expect(program.getByText('Программа курса', { exact: false })).toHaveCount(1)
  await expect(program).toContainText('7 разделов · 21 тема')
  await expect(program.getByText('Визуализация проекта')).toBeVisible()
  await expect(program.getByText('Горячие клавиши')).toBeVisible()
  const walls = program.getByText('Способы создания, построения и редактирования')
  await expect(walls).toBeHidden()
  await program.getByText('Основы моделирования зданий').click()
  await expect(walls).toBeVisible()
  await program.getByText('Вся программа, ещё 2').click()
  await expect(program.getByText('Проверка модели')).toBeVisible()
  await expect(page.locator('#dates')).toContainText('Дату ещё не назначили')
})

test('дни недели — в расписании, на странице курса и в корзине', async ({ page }) => {
  await open(page, '/schedule')
  const row = page.locator('li', { has: page.locator(`a[href="/courses/${COURSES.revit.slug}"]`) })
  await expect(row.first()).toContainText('по будням 18:30–21:00')
  await open(page, `/courses/${COURSES.revit.slug}`)
  await expect(page.locator('#course-buy')).toContainText('по будням 18:30–21:00')
  await putInCart(page, COURSES.revit)
  await expect(page.locator('main article')).toContainText('по будням 18:30–21:00')
  await expect(page.locator('main')).not.toContainText('Zoom')
  // Занятия через непонятные дни: у этой группы дни не пишем.
  await open(page, `/courses/${COURSES.autocad.slug}`)
  await expect(page.locator('#course-buy')).toContainText('18:30–21:00')
  await expect(page.locator('#course-buy')).not.toContainText('по будням')
})

test('каталог: статус группы виден в карточке, формат — у даты', async ({ page }) => {
  await open(page, '/courses?q=курс стенда revit')
  const card = (slug: string) =>
    page.locator('main li', { has: page.locator(`a[href="/courses/${slug}"]`) })
  const revit = card(COURSES.revit.slug)
  await expect(revit.getByText('Идёт набор').filter({ visible: true })).toHaveCount(1)
  await expect(revit).toContainText(/Ближайший\sстарт:\s.+,\sонлайн/)
  await open(page, '/courses?q=резерв')
  await expect(
    card(COURSES.reserve.slug)
      .getByText(/^(Резерв|Запись\sв\sрезерв)$/)
      .filter({ visible: true }),
  ).toHaveCount(1)
  await expect(page.locator('main')).not.toContainText('Zoom')
  await noSideScroll(page)
})
