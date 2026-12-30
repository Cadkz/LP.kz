import type { APIRequestContext, Page } from '@playwright/test'
import { ADMIN, OUTSIDE_URL, SITE_URL } from '../stand/settings.mjs'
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
  submitButton,
  test,
  useBank,
} from './stand'

// Второй UX-аудит 28.12.2026, пачка 2 «Группа изменилась». Каждой проверке — своя группа: перенос и отмена
// не задевают соседей.

type OrderDoc = {
  id: number
  number: string
  invoiceToken: string
  moneyState: string
  received: number
  leftToPay: number
  total: number
  seatsTaken: { launch: number; seats: number }[] | null
  items: { id: string; launch: number; seats: number; refusedAt: string | null }[]
}
type Money = {
  received: number
  left: number
  state: string
  refund: { card: boolean; seats: { key: string; name: string }[] }
  history: { markId: number | null; refund: boolean }[]
}
type Event = { key: string; people: { key: string; pending: boolean }[]; letters: unknown[] }
type View = { events: Event[]; version: string; people: { key: string; pending: boolean }[] }

const headers = { origin: SITE_URL }
const post = async <T>(request: APIRequestContext, url: string, data: unknown) => {
  let reply = await request.post(url, { data, headers })
  // Проверки входят под одним сотрудником: чужой вход в ту же секунду мог закрыть наш.
  if (reply.status() === 403) {
    await request.post('/api/users/login', { data: ADMIN })
    reply = await request.post(url, { data, headers })
  }
  return { status: reply.status(), body: (await reply.json()) as T & { error?: string } }
}
const money = (request: APIRequestContext, orderId: number, data: object) =>
  post<{ money: Money; message: string }>(request, '/api/admin/order-money', { orderId, ...data })
const changes = (request: APIRequestContext, id: number, data: object) =>
  post<{ view: View; message: string }>(request, '/api/admin/changes', { id, ...data })
const docOf = async <T>(request: APIRequestContext, path: string) => {
  let reply = await request.get(`/api/${path}`)
  if (!reply.ok()) {
    await request.post('/api/users/login', { data: ADMIN })
    reply = await request.get(`/api/${path}`)
  }
  return (await reply.json()) as T
}

const loadOrder = (request: APIRequestContext, id: number) =>
  docOf<OrderDoc>(request, `orders/${id}?depth=0`)

const OTHER = 'Проверка перевода'

const day = (shift: number) => {
  const date = new Date(Date.now() + shift * 86_400_000)
  return `${date.toISOString().slice(0, 10)}T12:00:00.000Z`
}
/** «11 января» — как дату пишет сайт. */
const said = (value: string) =>
  new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone: 'UTC' })

/**
 * Своя группа проверки: 5 свободных мест, дни уроков сайт точно не знает. Курс — черновик: на сайте её нет,
 * и соседние проверки в неё не попадут.
 */
async function newLaunch(request: APIRequestContext, start: number, extra: object = {}) {
  const course = await post<{ doc: { id: number } }>(request, '/api/courses', {
    title: OTHER,
    slug: `stend-perevod-${crypto.randomUUID()}`,
    status: 'draft',
  })
  expect(course.status, JSON.stringify(course.body)).toBe(201)
  const code = `П-${Date.now()}-${Math.floor(Math.random() * 1000)}`
  const reply = await post<{ doc: { id: number; start: string } }>(request, '/api/launches', {
    status: 'open',
    code,
    course: course.body.doc.id,
    start: day(start),
    end: day(start + 10),
    days: 6,
    time: '18:30–21:00',
    format: 'online',
    price: 110_000,
    seatsFree: 5,
    ...extra,
  })
  expect(reply.status, reply.body.error).toBe(201)
  return { ...reply.body.doc, code }
}

const launchDoc = (request: APIRequestContext, id: number) =>
  docOf<{ seatsFree: number }>(request, `launches/${id}?depth=0`)

/** Заказ через Kaspi: частное лицо или организация на несколько мест. */
async function order(
  page: Page,
  request: APIRequestContext,
  person: Person,
  pay: 'booking' | 'full' | null,
) {
  await putInCart(page, COURSES.paid)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="kaspi"]').check()
  if (pay === 'booking') await page.locator('input[name="payMode"]').last().check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заказ принят')
  const found = await signedOrder(request, person)
  if (pay) {
    const reply = await money(request, found.id, {
      action: 'mark',
      key: crypto.randomUUID(),
      what: pay,
      method: 'kaspi',
      seen: 0,
    })
    expect(reply.status, reply.body.error).toBe(200)
  }
  return loadOrder(request, found.id)
}

/** Вход сотрудника и заказ этого человека. */
async function signedOrder(request: APIRequestContext, person: Person) {
  await request.post('/api/users/login', { data: ADMIN })
  const { docs } = await docOf<{ docs: OrderDoc[] }>(
    request,
    `orders?where[buyer.email][equals]=${encodeURIComponent(person.email)}&sort=-createdAt&depth=0`,
  )
  const doc = docs[0]
  if (!doc) throw new Error('Заказа нет')
  return doc
}

const transfer = (request: APIRequestContext, doc: OrderDoc, to: number, extra: object = {}) =>
  changes(request, doc.id, {
    action: 'transfer',
    key: crypto.randomUUID(),
    itemId: doc.items[0]?.id,
    from: doc.items[0]?.launch,
    to,
    reason: 'проверка стенда',
    ...extra,
  })

const lettersOf = async (email: string, subject: RegExp) => {
  const reply = await fetch(`${OUTSIDE_URL}/letters?to=${encodeURIComponent(email)}`)
  return ((await reply.json()) as { subject: string }[]).filter((item) =>
    subject.test(item.subject),
  )
}

/** Экран 1200 с полосой прокрутки Windows — 1185 на саму страницу. */
async function narrow(page: Page, paths: string[]) {
  if ((page.viewportSize()?.width ?? 0) < 1200) return
  await page.setViewportSize({ width: 1185, height: 900 })
  await noSideScroll(page)
  for (const path of paths) await open(page, path)
}

async function signIn(page: Page) {
  await page.goto('/admin/login')
  await page.locator('input[name="email"]').fill(ADMIN.email)
  await page.locator('input[name="password"]').fill(ADMIN.password)
  await page.locator('button[type="submit"]').click()
  await expect(page).not.toHaveURL(/login/)
}

test('перевод в другую группу: заказ, места, кабинет, срок доплаты и одно письмо', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(120_000)
  const doc = await order(page, request, person, 'booking')
  const next = await newLaunch(request, 40)
  const from = doc.items[0]?.launch ?? 0
  expect(doc.seatsTaken).toMatchObject([{ launch: from, seats: 1 }])

  const key = crypto.randomUUID()
  const moved = await transfer(request, doc, next.id, { key })
  expect(moved.status, moved.body.error).toBe(200)
  // То же нажатие второй раз ничего не меняет.
  expect((await transfer(request, doc, next.id, { key })).body.message).toBe('Уже переведено.')
  // Другой сотрудник смотрит на старую страницу.
  expect((await transfer(request, doc, next.id)).status).toBe(409)

  const after = await loadOrder(request, doc.id)
  expect(after.items[0]?.launch).toBe(next.id)
  expect(after.seatsTaken).toMatchObject([{ launch: next.id, seats: 1 }])
  expect((await launchDoc(request, next.id)).seatsFree).toBe(4)
  for (const name of ['received', 'leftToPay', 'total', 'moneyState'] as const)
    expect(after[name], name).toBe(doc[name])
  const members = await docOf<{ docs: { group: { launch: number } }[] }>(
    request,
    `group-members?where[order][equals]=${doc.id}&depth=1`,
  )
  expect(members.docs.map((member) => member.group.launch)).toEqual([next.id])

  // Письмо само не ушло; отправили дважды — пришло одно.
  const subject = /^Вас\sперевели\sв\sдругую\sгруппу/
  expect(await lettersOf(person.email, subject)).toHaveLength(0)
  const event = moved.body.view.events[0]
  const tell = () =>
    changes(request, doc.id, { action: 'order-tell', event: event?.key, keys: [person.email] })
  const [one, two] = await Promise.all([tell(), tell()])
  expect([one.status, two.status]).toEqual([200, 200])
  expect((await tell()).body.message).toContain('второй раз не шлём')
  const letter = await letterTo(person.email, subject)
  const until = said(day(39))
  expect(letter.text).toContain(`не позже ${until}`)
  expect(letter.text).toContain('платить заново не нужно')
  expect(letter.text).toContain('в личном кабинете')
  expect(await lettersOf(person.email, subject)).toHaveLength(1)

  // Кабинет: новая группа, дата доплаты от неё, дни уроков — только старт.
  await register(page, person)
  await open(page, '/cabinet')
  await page.getByRole('link', { name: 'Открыть курс' }).first().click()
  const main = page.locator('main')
  await expect(main).toContainText(`не позже ${until}`)
  await expect(main.getByRole('listitem').filter({ hasText: 'Урок 1' }).first()).toContainText(
    said(next.start),
  )
  await expect(main.getByText('Дни уточняются', { exact: true })).toHaveCount(5)
  await noSideScroll(page)
  await narrow(page, ['/cabinet', '/cabinet/orders', '/cabinet/help?about=refund'])
})

test('организация: перевели одного из трёх — деньги те же, остальные на месте', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(90_000)
  await putInCart(page, COURSES.paid)
  await page.getByText('Организация', { exact: true }).click()
  await fillPerson(page, person)
  await page.locator('input[name="buyer.company"]').fill('ТОО «Выдуманная компания»')
  await page.locator('input[name="buyer.bin"]').fill('999940999999')
  await page.locator('input[name="buyer.address"]').fill('Астана, ул. Выдуманная, 2')
  await page
    .getByRole('button', { name: /Больше\sмест|Добавить\sместо|Увеличить/ })
    .first()
    .click()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Заказ принят')
  const found = await signedOrder(request, person)
  expect(found.items[0]?.seats).toBe(2)
  await money(request, found.id, {
    action: 'mark',
    key: crypto.randomUUID(),
    what: 'full',
    method: 'invoice',
    seen: 0,
  })
  const doc = await loadOrder(request, found.id)
  const next = await newLaunch(request, 45)
  const moved = await transfer(request, doc, next.id, { seats: [`${doc.items[0]?.id}:1`] })
  expect(moved.status, moved.body.error).toBe(200)
  const after = await loadOrder(request, doc.id)
  expect(after.items.map((item) => [item.launch, item.seats])).toEqual([
    [doc.items[0]?.launch, 1],
    [next.id, 1],
  ])
  expect(after.received).toBe(doc.received)
  expect(after.moneyState).toBe('paid')
  expect((await launchDoc(request, next.id)).seatsFree).toBe(4)
  const members = await docOf<{ docs: { seatKey: string }[] }>(
    request,
    `group-members?where[order][equals]=${doc.id}&depth=0`,
  )
  expect(members.docs).toHaveLength(2)

  // Один отказался: вернули его часть, второй учится дальше.
  const place = after.items[1]
  const back = await money(request, doc.id, {
    action: 'refund',
    key: crypto.randomUUID(),
    method: 'invoice',
    amount: 50_000,
    place: 'leave',
    seats: [`${place?.id}:0`],
    reason: 'сотрудник уволился',
    seen: after.received,
  })
  expect(back.status, back.body.error).toBe(200)
  const left = await loadOrder(request, doc.id)
  expect([left.moneyState, left.leftToPay]).toEqual(['paid', 0])
  expect(left.received).toBe(after.received - 50_000)
  expect(left.items.map((item) => Boolean(item.refusedAt))).toEqual([false, true])
  expect((await launchDoc(request, next.id)).seatsFree).toBe(5)
})

test('перенос и отмена группы: письмо — кнопкой и один раз, в кабинете — по-новому', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(120_000)
  const doc = await order(page, request, person, 'booking')
  const own = await newLaunch(request, 30)
  await transfer(request, doc, own.id)
  await register(page, person)

  const patch = async (data: object) => {
    await expect(async () => {
      const reply = await request.patch(`/api/launches/${own.id}`, { data, headers })
      if (reply.status() === 403) await request.post('/api/users/login', { data: ADMIN })
      expect(reply.status()).toBe(200)
    }).toPass({ timeout: 10_000 })
  }
  const view = async () => (await changes(request, own.id, { action: 'launch' })).body.view
  expect((await view()).people).toEqual([])
  // Цену или места поменяли — это не повод для письма.
  await patch({ seatsFree: 3 })
  expect((await view()).people).toEqual([])

  await patch({ start: day(37), end: day(47) })
  const move = await view()
  expect(move.people).toMatchObject([{ key: person.email, pending: true }])
  const subject = /^Старт\sкурса\sперенесли/
  expect(await lettersOf(person.email, subject)).toHaveLength(0)
  const tell = (version: string) =>
    changes(request, own.id, { action: 'launch-tell', version, keys: [person.email] })
  await Promise.all([tell(move.version), tell(move.version)])
  const letter = await letterTo(person.email, subject)
  expect(letter.text).toContain('Раньше было')
  expect(letter.text).toContain(`не позже ${said(day(36))}`)
  expect(await lettersOf(person.email, subject)).toHaveLength(1)
  expect((await view()).people).toMatchObject([{ pending: false }])
  await open(page, '/cabinet/orders')
  await expect(page.locator('main')).toContainText(`не позже ${said(day(36))}`)

  await patch({ status: 'cancelled' })
  // Текст на экране — о прежней перемене: сервер просит посмотреть новый.
  expect((await tell(move.version)).status).toBe(409)
  await tell((await view()).version)
  expect((await letterTo(person.email, /^Группа\sотменена/)).text).toContain(
    'вернуть все деньги без удержаний',
  )
  await open(page, '/cabinet/orders')
  await expect(page.locator('main')).toContainText('группа отменена')
  await expect(page.getByRole('link', { name: /Оплатить/ })).toHaveCount(0)
  await open(page, '/cabinet')
  await expect(page.getByRole('link', { name: /Оплатить/ })).toHaveCount(0)
  await open(page, `/pay/${doc.number}?key=${doc.invoiceToken}`)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Группа отменена')
})

test('возврат части: остаток, место, уроки и письмо; записали по ошибке — всё вернулось', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(120_000)
  const doc = await order(page, request, person, 'full')
  const own = await newLaunch(request, 33)
  await transfer(request, doc, own.id)
  const seat = `${doc.items[0]?.id}:0`
  const ask = (data: object) =>
    money(request, doc.id, {
      action: 'refund',
      key: crypto.randomUUID(),
      method: 'kaspi',
      place: 'leave',
      seats: [seat],
      reason: 'отказался за 3 дня',
      seen: doc.received,
      ...data,
    })
  expect((await ask({ amount: doc.received + 1 })).status).toBe(400)
  expect((await ask({ amount: 1000, reason: '' })).status).toBe(400)
  expect((await ask({ amount: doc.received, place: 'keep' })).status).toBe(400)
  const back = await ask({ amount: doc.received - 10_000 })
  expect(back.status, back.body.error).toBe(200)

  const gone = await loadOrder(request, doc.id)
  expect([gone.moneyState, gone.received, gone.leftToPay]).toEqual(['refunded', 10_000, 0])
  expect(gone.seatsTaken).toBeNull()
  expect((await launchDoc(request, own.id)).seatsFree).toBe(5)
  await register(page, person)
  await open(page, '/cabinet')
  await expect(page.locator('main')).toContainText('Действующих курсов нет')
  await expect(page.locator('main')).not.toContainText(OTHER)
  await open(page, '/cabinet/orders')
  await expect(page.locator('main')).toContainText('Деньги возвращены')
  await expect(page.getByRole('link', { name: /Оплатить|Отказаться/ })).toHaveCount(0)

  const subject = /^Вернули\s/
  expect(await lettersOf(person.email, subject)).toHaveLength(0)
  const { body } = await changes(request, doc.id, { action: 'order' })
  const event = body.view.events.find((item) => item.key.startsWith('refund'))
  await changes(request, doc.id, {
    action: 'order-tell',
    event: event?.key,
    keys: [person.email],
    note: 'Удержали стоимость лицензии.',
  })
  const letter = await letterTo(person.email, subject)
  expect(letter.text).toContain('Запись на курс отменена')
  expect(letter.text).toContain('Удержали стоимость лицензии.')
  expect(letter.text).not.toContain('за 3 дня')

  const markId = back.body.money.history.find((line) => line.refund)?.markId
  await money(request, doc.id, { action: 'cancel', markId, reason: 'не тот заказ' })
  const again = await loadOrder(request, doc.id)
  expect([again.moneyState, again.received]).toEqual(['paid', doc.received])
  expect((await launchDoc(request, own.id)).seatsFree).toBe(4)
  await open(page, '/cabinet')
  await expect(page.locator('main')).toContainText(OTHER)
})

test('возврат на карту: сайт только спрашивает банк, сумму ставит его ответ', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(120_000)
  await useBank(page)
  await putInCart(page, COURSES.paid)
  await fillPerson(page, person)
  await page.locator('input[name="payment"][value="card"]').check()
  await page.locator('input[name="payMode"]').first().check()
  await page.locator('input[name="consent"]').check()
  await submitButton(page).filter({ visible: true }).first().click()
  await expect(page).toHaveURL(/\/pay\/.+back=ok/, { timeout: 20_000 })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Вы записаны')
  const doc = await signedOrder(request, person)
  const ask = (data: object = {}) =>
    money(request, doc.id, {
      action: 'refund-check',
      place: 'keep',
      seats: [],
      reason: 'скидка',
      ...data,
    })
  // В банке ничего не вернули — в заказе ничего не меняется.
  const early = await ask()
  expect(early.status).toBe(409)
  expect(early.body.error).toContain('Банк ещё не показывает возврат')
  // Отметить возврат на карту руками нельзя.
  const byHand = await money(request, doc.id, {
    action: 'refund',
    key: crypto.randomUUID(),
    method: 'card',
    amount: 1000,
    place: 'keep',
    seats: [],
    reason: 'руками',
    seen: doc.received,
  })
  expect(byHand.status).toBe(400)
  expect((await loadOrder(request, doc.id)).received).toBe(doc.received)

  const { docs } = await docOf<{ docs: { invoiceId: string }[] }>(
    request,
    `payments?where[orderNumber][equals]=${doc.number}&where[state][equals]=paid&depth=0`,
  )
  const invoiceId = docs[0]?.invoiceId ?? ''
  const refund = (amount: number) =>
    fetch(`${OUTSIDE_URL}/bank/refund`, {
      method: 'POST',
      body: JSON.stringify({ invoiceId, amount }),
    })
  await refund(30_000)
  const part = await ask()
  expect(part.status, part.body.error).toBe(200)
  const after = await loadOrder(request, doc.id)
  expect([after.moneyState, after.received, after.leftToPay]).toEqual([
    'paid',
    doc.received - 30_000,
    0,
  ])
  // Нажали ещё раз — второй записи нет.
  expect((await ask()).status).toBe(409)

  // Вернули остальное: отказ, место свободно.
  await refund(doc.received - 30_000)
  const seat = part.body.money.refund.seats[0]?.key
  const rest = await ask({ place: 'leave', seats: [seat], reason: 'отказался' })
  expect(rest.status, rest.body.error).toBe(200)
  const gone = await loadOrder(request, doc.id)
  expect([gone.moneyState, gone.received, gone.leftToPay]).toEqual(['refunded', 0, 0])
  expect(gone.seatsTaken).toBeNull()
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Деньги вернули')
  await expect(page.locator('main')).not.toContainText('К оплате сейчас')
  await expect(page.getByRole('button', { name: /Оплатить/ })).toHaveCount(0)
})

test('кабинет: просьба о переносе или отказе уходит менеджеру, заказ не меняется', async ({
  page,
  person,
  request,
}) => {
  test.setTimeout(90_000)
  const doc = await order(page, request, person, 'booking')
  await register(page, person)
  await open(page, '/cabinet/orders')
  await page.getByRole('link', { name: 'Отказаться от курса' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Отказаться от курса')
  const main = page.locator('main')
  await expect(main).toContainText('Это просьба: решение примет менеджер')
  await expect(main).toContainText('Заказ: ')
  await noSideScroll(page)
  await expect(async () => {
    await page.locator('input[name="phone"]').fill(person.phone)
    await page.getByRole('button', { name: 'Отправить' }).click()
    await expect(main).toContainText('запись и оплата остаются как есть', { timeout: 3000 })
  }).toPass({ timeout: 20_000 })
  const { docs } = await docOf<{ docs: { comment: string }[] }>(
    request,
    `course-requests?where[contactEmail][equals]=${encodeURIComponent(person.email)}&depth=0`,
  )
  expect(docs).toHaveLength(1)
  expect(docs[0]?.comment).toContain('Отказаться от курса')
  expect(docs[0]?.comment).toContain(doc.number)
  const after = await loadOrder(request, doc.id)
  expect([after.moneyState, after.received]).toEqual([doc.moneyState, doc.received])
  // Чужой номер в адресе ничего не показывает.
  await open(page, `/cabinet/help?about=transfer&order=${doc.id - 1}`)
  await expect(main).not.toContainText('Заказ: ')
})

test('напоминание — о новой группе, ссылка на занятие — в кабинете', async ({
  page,
  person,
  request,
}) => {
  const now = new Date(Date.now() + 5 * 3_600_000)
  const minutes = now.getUTCHours() * 60 + now.getUTCMinutes() + 90
  test.skip(minutes > 23 * 60, 'Поздний вечер: занятие через полтора часа уже завтра')
  const clock = `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`
  const doc = await order(page, request, person, 'full')
  const today = `${now.toISOString().slice(0, 10)}T12:00:00.000Z`
  const own = await newLaunch(request, 0, { start: today, time: clock })
  const moved = await transfer(request, doc, own.id)
  expect(moved.status, moved.body.error).toBe(200)
  const tick = () =>
    request.get('/api/cron/tick', {
      headers: { authorization: 'Bearer stand-cron-secret-0123456789abcdef' },
    })
  expect((await tick()).status()).toBe(200)
  await tick()
  const subject = /^Сегодня\sв\s.+\sначинается\sкурс/
  const letter = await letterTo(person.email, subject)
  expect(letter.text).toContain('Ссылка на Zoom появится в личном кабинете перед занятием')
  expect(letter.text).not.toContain('пришлёт менеджер')
  expect(await lettersOf(person.email, subject)).toHaveLength(1)
})

test('админка: перевод, письмо и возврат кнопками; список заказов', async ({
  page,
  person,
  request,
}, info) => {
  test.skip(info.project.name !== '1440', 'Админку смотрим на компьютере')
  test.setTimeout(150_000)
  const doc = await order(page, request, person, 'full')
  const own = await newLaunch(request, 52)
  await signIn(page)

  await page.goto(`/admin/collections/orders/${doc.id}`)
  const block = page.getByRole('region', { name: 'Группа и письма' })
  await block.getByRole('button', { name: 'Перевести в другую группу' }).click()
  const group = block.getByLabel('Новая группа')
  await expect(group.locator(`option[value="${own.id}"]`)).toHaveCount(1)
  await group.selectOption(String(own.id))
  await block.getByRole('button', { name: 'Перевести', exact: true }).click()
  await expect(block).toContainText('Оплата осталась прежней')
  await expect(block.getByText('Текст письма')).toHaveCount(1)
  await block.getByRole('button', { name: 'Отправить письмо: 1' }).dblclick()
  await expect(block).toContainText('Отправлено писем: 1.')
  await expect(block.getByRole('button', { name: /Отправить\sписьмо/ })).toHaveCount(0)
  expect(await lettersOf(person.email, /^Вас\sперевели/)).toHaveLength(1)

  // Перенос: блок в карточке группы, строка на рабочем столе и страница «Письма о переменах».
  await request.patch(`/api/launches/${own.id}`, { data: { time: '10:00–13:00' }, headers })
  await page.goto('/admin')
  await expect(page.getByText('Людям ещё не сообщили о переменах')).toBeVisible()
  await page.goto('/admin/letters')
  await expect(page.getByRole('heading', { name: new RegExp(own.code) })).toBeVisible()
  await page.goto(`/admin/collections/launches/${own.id}`)
  const letters = page.getByRole('region', { name: 'Письма о переменах группы' })
  await expect(letters).toContainText('Касается оплативших: 1')
  await letters.getByRole('button', { name: 'Сообщили сами, письмо не нужно' }).click()
  await expect(letters).toContainText('сообщили сами — 1')
  expect(await lettersOf(person.email, /^Расписание\sкурса\sизменилось/)).toHaveLength(0)

  // Возврат части — в блоке «Оплата», письмо появляется ниже само.
  await page.goto(`/admin/collections/orders/${doc.id}`)
  const pay = page.getByRole('region', { name: 'Оплата заказа' })
  await pay.getByRole('button', { name: 'Вернули деньги' }).click()
  await pay.getByLabel('Сколько вернули, ₸').fill('40000')
  await pay.getByText('Отказался: место освобождается').click()
  await pay.getByLabel('Причина (видят только сотрудники)').fill('передумал')
  await pay.getByRole('button', { name: /Записать\sвозврат/ }).click()
  await expect(pay).toContainText('Деньги вернули')
  await expect(block).toContainText('Возврат')
  await expect(block.getByRole('button', { name: 'Отправить письмо: 1' })).toBeVisible()

  // Список: курс, телефон, поиск по телефону, вкладка «Без оплаты».
  await page.goto('/admin/collections/orders')
  const head = page.locator('table thead')
  await expect(head).toContainText('Курс')
  await expect(head).toContainText('Телефон')
  const tab = page.getByRole('link', { name: /^Без\sоплаты:\s\d+$/ })
  await expect(tab).toBeVisible()
  await tab.click()
  await expect(page.getByRole('link', { name: /^Без\sоплаты/ })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.goto(`/admin/collections/orders?search=${encodeURIComponent(person.email)}`)
  await expect(page.locator('table tbody tr')).toHaveCount(1)
  await expect(page.locator('table tbody')).toContainText(`${OTHER} (отказ)`)
})
