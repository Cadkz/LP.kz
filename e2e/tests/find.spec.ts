import { ADMIN, SITE_URL } from '../stand/settings.mjs'
import { COURSES, expect, noSideScroll, open, putInCart, test } from './stand'

// Второй UX-аудит 28.12.2026, пачка 3 «Найти и выбрать».

const FULL = { slug: 'stend-full', title: 'Геология. Мест нет на стенде' }
const CANCELLED = { slug: 'stend-cancelled', title: 'Геодезия. Отмена на стенде' }
const MIXED = 'stend-offline'

test('два курса в корзине: сколько их, «Оставить только этот» и «Вернуть» (№ 7)', async ({
  page,
}) => {
  await putInCart(page, COURSES.autocad)
  // Один курс — ни счёта, ни кнопки.
  await expect(page.getByText(/В\sзаказе\s\d/)).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Оставить\sтолько\sэтот/ })).toHaveCount(0)

  await putInCart(page, COURSES.revit)
  await expect(page.getByText('В заказе 2 курса.')).toBeVisible()
  // Сайт сам ничего не убрал.
  await expect(page.locator('main article')).toHaveCount(2)
  await noSideScroll(page)

  await page
    .locator('main article', { hasText: COURSES.revit.title })
    .getByRole('button', { name: /Оставить\sтолько\sэтот/ })
    .click()
  await expect(page.locator('main article')).toHaveCount(1)
  await expect(page.locator('main article')).toContainText(COURSES.revit.title)
  await expect(page.getByText(/В\sзаказе\s\d/)).toHaveCount(0)

  await page.getByRole('button', { name: 'Вернуть' }).click()
  await expect(page.locator('main article')).toHaveCount(2)
  await expect(page.locator('main article').first()).toContainText(COURSES.autocad.title)
})

test('группа заполнена или отменена — так и сказано (№ 19)', async ({ page }) => {
  for (const [course, words] of [
    [FULL, /Группа\s.+\sзаполнена/],
    [CANCELLED, /Группу\s.+\sотменили/],
  ] as const) {
    await open(page, `/courses/${course.slug}`)
    await expect(page.locator('#dates')).toContainText(words)
    await expect(page.locator('#course-buy')).toContainText(words)
    await expect(page.locator('main')).not.toContainText('Дату ещё не назначили')
    await putInCart(page, course)
    await expect(page.locator('main article')).toContainText(words)
    await expect(page.locator('main article')).not.toContainText('Дат пока нет')
    await page.getByRole('button', { name: 'Убрать' }).click()
  }
})

test('группу отменили, пока курс лежал в корзине (№ 19)', async ({ page, request }, info) => {
  await request.post('/api/users/login', { data: ADMIN })
  const headers = { Origin: SITE_URL }
  // Своя группа у каждой ширины экрана: соседним проверкам не мешает.
  const at = (days: number) =>
    `${new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)}T12:00:00.000Z`
  const course = await request.post('/api/courses', {
    headers,
    data: {
      title: `Плотницкое дело на стенде ${info.project.name}`,
      slug: `stend-otmena-${info.project.name}`,
      status: 'published',
      payNow: true,
      price: 90_000,
    },
  })
  const { doc } = (await course.json()) as { doc: { id: number; slug: string; title: string } }
  const made = await request.post('/api/launches', {
    headers,
    data: {
      status: 'open',
      source: 'admin',
      code: `ОТ-${info.project.name}`,
      course: doc.id,
      start: at(20),
      end: at(25),
      time: '19:00–21:00',
      format: 'online',
      price: 90_000,
      seatsFree: 5,
    },
  })
  const launch = ((await made.json()) as { doc: { id: number } }).doc.id
  await putInCart(page, doc)
  await expect(page.locator('main article')).toContainText('Оплата на сайте')
  await request.patch(`/api/launches/${launch}`, { headers, data: { status: 'cancelled' } })
  await page.reload()
  await expect(page.locator('main [role="status"]').first()).toContainText(/Группу\s.+\sотменили/)
  await expect(page.locator('main article')).toContainText('Без оплаты')
  // Курс проверки не остаётся в каталоге соседних тестов.
  await request.patch(`/api/courses/${doc.id}`, { headers, data: { status: 'draft' } })
})

test('ваучер на экзамен — не курс (№ 22)', async ({ page }) => {
  await open(page, '/courses/stend-ekzamen')
  const main = page.locator('main')
  await expect(main).not.toContainText(
    /Дату\sещё\sне\sназначили|Когда\sстарт|Готовим\sкомпьютер|Скачать\sPDF|Похожие\sкурсы|Узнать\sо\sстарте|групп[ау]\sдля\sкомпании/i,
  )
  await main.getByRole('link', { name: 'Оставить заявку на ваучер' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ваучер на экзамен ACP')
  await expect(page.locator('textarea')).toHaveValue(/купить\sваучер/)
})

test('рассрочка и «как проходит» — про этот курс и выбранную группу (№ 23, 24)', async ({
  page,
}) => {
  await open(page, `/courses/${MIXED}`)
  const answer = page.locator('details', { hasText: 'в рассрочку' })
  await answer.locator('summary').click()
  await expect(answer).toContainText(/₸\sв\sмесяц,\s12\sмесяцев/)
  await expect(answer).not.toContainText('части курсов')
  const how = page.locator('#how')
  await expect(how).toContainText('Занятия идут онлайн')
  await expect(how).toContainText('Есть и очная группа')
  await page.locator('#dates label').nth(1).click()
  await expect(how).toContainText('Занятия идут очно')
  await expect(how).not.toContainText('Занятия идут онлайн')

  await open(page, `/courses/${COURSES.noDate.slug}`)
  const later = page.locator('details', { hasText: 'в рассрочку' })
  await later.locator('summary').click()
  await expect(later).toContainText('Цены у курса пока нет')
})

test('«Чем отличается» — в каталоге, поиске и на странице курса (№ 17)', async ({ page }) => {
  await open(
    page,
    '/courses?q=%D1%81%D0%BA%D0%B0%D0%BD%D0%B8%D1%80%D0%BE%D0%B2%D0%B0%D0%BD%D0%B8%D0%B5',
  )
  await expect(page.getByText('Чем отличается: учебный пример').first()).toBeVisible()
  await open(page, `/courses/${MIXED}`)
  await expect(page.getByText('Чем отличается этот курс:')).toBeVisible()
})

test('поиск: опечатка, разговорное название, уровень (№ 27, 28)', async ({ page }) => {
  for (const [query, title] of [
    ['автокат', 'AutoCAD'],
    ['revti', 'Revit'],
    ['автокад с нуля', 'AutoCAD'],
  ] as const) {
    await open(page, `/search?q=${encodeURIComponent(query)}`)
    await expect(page.locator('main h3').first()).toContainText(title)
  }
  await open(page, `/search?q=${encodeURIComponent('автокат')}`)
  await expect(page.getByText('Показали по запросу «автокад»')).toBeVisible()
  await open(page, '/search?q=autocad')
  await expect(page.getByText('Показали по запросу')).toHaveCount(0)
  // В каталоге — тот же поиск.
  await open(page, `/courses?q=${encodeURIComponent('автокат')}`)
  await expect(page.getByText('Показали по запросу «автокад»')).toBeVisible()
  await expect(page.locator('main h3').first()).toContainText('AutoCAD')
})

test('поиск отвечает на вопросы об условиях (№ 29)', async ({ page }) => {
  for (const [query, answer, href] of [
    ['возврат', 'Возврат и перенос', '/about/refund'],
    ['возрат', 'Возврат и перенос', '/about/refund'],
    ['адрес', 'ул. Выдуманная, 1', '/contacts'],
    ['телефон', '8 (701) 000-00-00', '/contacts'],
    ['цена', 'Цены курсов', '/schedule'],
    ['скидка', 'Скидки и бонусы', '/about/payment'],
    ['договор', 'Договор', '/about/oferta'],
    ['лицензия', 'только на время обучения', '/companies'],
    ['вечером', 'Занятия вечером', '/schedule'],
  ] as const) {
    await open(page, `/search?q=${encodeURIComponent(query)}`)
    const link = page.getByRole('list', { name: 'Коротко' }).getByRole('link')
    await expect(link.first()).toContainText(answer)
    await expect(link.first()).toHaveAttribute('href', href)
    await expect(page.locator('main')).not.toContainText('ничего не нашли')
  }
})

test.describe('1200 с полосой прокрутки Windows (1185)', () => {
  test.use({ viewport: { width: 1185, height: 800 } })
  test('новое помещается', async ({ page }, info) => {
    test.skip(info.project.name !== '1440', 'Ширина задана — одного раза достаточно')
    await putInCart(page, COURSES.autocad)
    await putInCart(page, COURSES.revit)
    await noSideScroll(page)
    for (const path of [
      '/courses/stend-ekzamen',
      `/courses/${MIXED}`,
      `/courses/${FULL.slug}`,
      `/courses/${CANCELLED.slug}`,
      `/search?q=${encodeURIComponent('возврат')}`,
      '/courses',
    ])
      await open(page, path)
  })
})
