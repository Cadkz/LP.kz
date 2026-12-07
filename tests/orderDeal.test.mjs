import assert from 'node:assert/strict'
import test from 'node:test'
import { createBitrix24Client } from '../src/domain/bitrix24Client.mjs'
import {
  dealComment,
  dealTitle,
  toBitrix24Deal,
  toBitrix24DealRows,
} from '../src/domain/bitrix24Deal.mjs'
import {
  buildInvoice,
  courseInvoiceRow,
  missingRequisites,
  money,
  vatInside,
} from '../src/domain/invoice.mjs'
import { attemptDelivery } from '../src/domain/outbox.mjs'

const WEBHOOK = 'https://orient.bitrix24.kz/rest/69/s3cr3tkey123/'
const KEY = '7c9e6679-7425-40de-944b-e07fc1f90ae7'

const deal = {
  entity: 'deal',
  idempotencyKey: KEY,
  orderNumber: 'LP-20261204-ABCDE',
  course: 'Revit. Базовый курс',
  launch: { code: '2703-RVTb', period: '1–14 марта 2027', format: 'онлайн в Zoom', price: 120000 },
  seats: 2,
  totalKzt: '240000',
  payment: { method: 'invoice', label: 'Счёт на оплату', months: null, monthly: null },
  buyer: {
    type: 'company',
    name: 'Бухгалтерия',
    phone: '+77172571100',
    email: 'buh@firma.kz',
    company: 'ТОО «Ромашка»',
    bin: '061040001127',
    address: 'г. Астана, ул. Пушкина, 6/1',
  },
  listeners: [
    { name: 'Сериков Арман', phone: '+77011112233', email: 'arman@firma.kz' },
    { name: 'Иванова Алия', phone: '+77020001122', email: 'aliya@firma.kz' },
  ],
  comment: 'Нужен договор',
  consent: { accepted: true, at: '2026-12-04T05:00:00Z', version: 'v1' },
  source: { button: 'Оформить заказ', page: '/courses/revit' },
  invoiceUrl: 'https://lp-kz.vercel.app/api/order/invoice?n=LP-20261204-ABCDE&t=abc',
}

/** Заказ из корзины: Revit на 2 места с бронью и рассрочкой, AutoCAD после подтверждения, LIRA в резерве. */
const cartDeal = {
  entity: 'deal',
  idempotencyKey: KEY,
  orderNumber: 'LP-20261207-CART1',
  lines: [
    {
      course: 'Revit. Базовый курс',
      path: 'pay',
      launch: { code: '2701-RVT', period: '18–29 января', format: 'онлайн в Zoom' },
      seats: 2,
      price: 240000,
      mode: 'booking',
      due: 40000,
      rest: 440000,
      installment: { months: 12, monthly: 36667, total: 440000 },
      listeners: [
        { name: 'Пестриков Сергей', phone: '+77011234567', email: 's@mail.kz' },
        { name: 'Иванова Алия', phone: '+77020001122', email: 'a@mail.kz' },
      ],
    },
    {
      course: 'AutoCAD 2D',
      path: 'confirm',
      launch: { code: null, period: '3–7 февраля', format: 'очно в учебном центре' },
      seats: 1,
      price: 98600,
      mode: 'full',
      due: 98600,
      rest: 0,
      installment: null,
      listeners: [{ name: 'Пестриков Сергей', phone: '+77011234567', email: 's@mail.kz' }],
    },
    {
      course: 'ЛИРА-САПР',
      path: 'reserve',
      launch: { code: '2705-LIR', period: '12–20 мая', format: 'онлайн в Zoom' },
      seats: 1,
      price: 150000,
      mode: 'full',
      due: 0,
      rest: 0,
      installment: null,
      listeners: [],
    },
  ],
  totalKzt: '578600',
  totals: { payNow: 40000, afterConfirm: 98600, rest: 440000 },
  payment: { method: 'kaspi-credit', label: 'Рассрочка Kaspi' },
  cardOnline: false,
  buyer: { ...deal.buyer, type: 'person', company: null, bin: null, address: null },
  comment: null,
  consent: deal.consent,
  source: { button: 'Корзина: оформить заказ', page: '/cart' },
  invoiceUrl: null,
}

/** Подставной портал: сделки, контакты, компании в памяти. */
function fakePortal({ knownPhone } = {}) {
  const store = { deal: [], contact: [], company: [] }
  const rows = {}
  const calls = []
  const ok = (result) => new Response(JSON.stringify({ result }), { status: 200 })
  const fetch = async (url, init) => {
    const method = url.replace(WEBHOOK, '').replace(/\.json$/, '')
    const params = JSON.parse(init.body)
    calls.push(method)
    const [, entity, action] = method.split('.')
    if (method === 'crm.duplicate.findbycomm')
      return ok(params.values[0] === knownPhone ? { CONTACT: [7] } : [])
    if (method === 'crm.deal.productrows.set') {
      rows[params.id] = params.rows
      return ok(true)
    }
    if (action === 'list')
      return ok(store[entity].filter((row) => row.ORIGIN_ID === params.filter.ORIGIN_ID))
    if (action === 'add') {
      const id = String(
        store[entity].length + 1 + { deal: 900, contact: 300, company: 600 }[entity],
      )
      store[entity].push({ ID: id, ...params.fields })
      return ok(Number(id))
    }
    return new Response(JSON.stringify({ error: 'ERROR_METHOD_NOT_FOUND' }), { status: 404 })
  }
  return { fetch, store, rows, calls }
}

test('сделка: название, сумма, комментарий со слушателями, счётом и следующим шагом', () => {
  assert.equal(dealTitle(deal), 'Заказ с сайта l-p.kz: Revit. Базовый курс (LP-20261204-ABCDE)')
  const comment = dealComment(deal)
  assert.match(comment, /Мест: 2 × 120\s000 ₸ = 240\s000 ₸/)
  assert.match(comment, /БИН 061040001127/)
  assert.match(comment, /2\. Иванова Алия, \+77020001122, aliya@firma\.kz/)
  assert.match(comment, /Счёт на оплату: https:/)
  assert.match(comment, /Нужен договор/)
  const { fields } = toBitrix24Deal(
    deal,
    { contactId: '1' },
    { test: true, categoryId: '4' },
  ).params
  assert.match(fields.TITLE, /^ТЕСТ сайта · Заказ/)
  assert.equal(fields.OPPORTUNITY, '240000')
  assert.equal(fields.CATEGORY_ID, '4')
  assert.equal(fields.ORIGIN_ID, KEY)
})

test('сделка из корзины: курсы строками, бронь, рассрочка, резерв без цены, что делать менеджеру', () => {
  assert.equal(
    dealTitle(cartDeal),
    'Заказ с сайта l-p.kz: Revit. Базовый курс и ещё 2 курса (LP-20261207-CART1)',
  )
  const comment = dealComment(cartDeal)
  assert.match(comment, /1\. Курс: Revit\. Базовый курс — оплата сразу/)
  assert.match(comment, /Бронь: 40\s000 ₸ сейчас, остаток 440\s000 ₸ — до старта/)
  assert.match(comment, /Рассрочка Kaspi на остаток: 12 мес\. по 36\s667 ₸/)
  assert.match(comment, /3\. Курс: ЛИРА-САПР — резерв, без оплаты/)
  assert.match(comment, /К оплате: сразу 40\s000 ₸; после подтверждения 98\s600 ₸/)
  assert.match(comment, /Выставьте в Kaspi\.kz счёт на рассрочку.*«Revit\. Базовый курс»/)
  assert.match(comment, /Проверьте места и подтвердите клиенту: «AutoCAD 2D»/)
  assert.match(comment, /Резерв: «ЛИРА-САПР»/)
  const rows = toBitrix24DealRows(cartDeal)
  assert.equal(rows.length, 3)
  assert.equal(rows[0].PRICE, '240000')
  assert.equal(rows[0].QUANTITY, 2)
  assert.equal(rows[2].PRICE, '0')
  assert.match(rows[2].PRODUCT_NAME, /резерв, без оплаты$/)
  const { fields } = toBitrix24Deal(cartDeal, {}).params
  assert.equal(fields.OPPORTUNITY, '578600')
})

test('прежний снимок заказа (один курс) по-прежнему уходит одной строкой', () => {
  const rows = toBitrix24DealRows(deal)
  assert.equal(rows.length, 1)
  assert.equal(rows[0].PRICE, '120000')
  assert.match(rows[0].PRODUCT_NAME, /^Revit\. Базовый курс \(2703-RVTb, 1–14 марта 2027\)$/)
})

test('сделка в портале: контакт, компания, сделка и строка курса; повтор не плодит дубли', async () => {
  const portal = fakePortal()
  const client = createBitrix24Client({ webhookUrl: WEBHOOK, fetch: portal.fetch })
  const first = await client.deliver(deal)
  assert.deepEqual(first, { status: 'sent', externalId: '901' })
  assert.equal(portal.store.contact.length, 1)
  assert.equal(portal.store.company[0].TITLE, 'ТОО «Ромашка»')
  assert.equal(portal.store.deal[0].CONTACT_ID, '301')
  assert.equal(portal.store.deal[0].COMPANY_ID, '601')
  assert.equal(portal.rows['901'][0].QUANTITY, 2)
  await client.deliver(deal)
  assert.equal(portal.store.deal.length, 1)
  assert.equal(portal.store.contact.length, 1)
  assert.equal(portal.store.company.length, 1)
})

test('покупатель с уже известным порталу телефоном — без нового контакта', async () => {
  const portal = fakePortal({ knownPhone: '+77011234567' })
  const client = createBitrix24Client({ webhookUrl: WEBHOOK, fetch: portal.fetch })
  const person = {
    ...deal,
    buyer: { ...deal.buyer, type: 'person', phone: '+77011234567', company: null },
  }
  await client.deliver(person)
  assert.equal(portal.store.contact.length, 0)
  assert.equal(portal.store.company.length, 0)
  assert.equal(portal.store.deal[0].CONTACT_ID, '7')
})

test('неясный итог у сделки: очередь ищет сделку, а не лид', async () => {
  const portal = fakePortal()
  const client = createBitrix24Client({ webhookUrl: WEBHOOK, fetch: portal.fetch })
  await client.deliver(deal)
  const patch = await attemptDelivery(
    { snapshot: deal, attempts: 1, ambiguous: true },
    client,
    new Date(),
  )
  assert.equal(patch.state, 'sent')
  assert.equal(patch.externalId, '901')
  assert.ok(portal.calls.includes('crm.deal.list'))
  assert.ok(!portal.calls.includes('crm.lead.list'))
})

const requisites = {
  name: 'ТОО «Лайн-Практик»',
  bin: '061040001127',
  address: 'г. Астана, ул. Пушкина, 6/1',
  bank: 'АО «Kaspi Bank»',
  iik: 'KZ40722S000008434533',
  bik: 'CASPKZKA',
  kbe: '17',
  knp: '',
  director: 'Четверня С. С.',
  vat: 'none',
  note: '',
}

test('счёт: реквизиты, строка курса, итог, НДС и сумма прописью', () => {
  assert.deepEqual(missingRequisites({ ...requisites, iik: ' ', director: '' }), [
    'ИИК',
    'руководитель',
  ])
  const row = courseInvoiceRow({
    course: 'Revit. Базовый курс',
    launch: deal.launch,
    seats: 2,
    price: 120000,
  })
  const invoice = buildInvoice(
    {
      number: deal.orderNumber,
      createdAt: '2026-12-03T20:30:00Z',
      buyer: { company: 'ТОО «Ромашка»', bin: '061040001127', address: 'Астана' },
      rows: [row],
    },
    requisites,
  )
  assert.equal(invoice.title, 'Счёт на оплату № LP-20261204-ABCDE от 4 декабря 2026 г.')
  assert.equal(invoice.rows[0].amount, '240 000,00')
  assert.equal(invoice.rows[0].quantity, 2)
  assert.match(invoice.rows[0].name, /код 2703-RVTb, 1–14 марта 2027, онлайн в Zoom/)
  assert.equal(invoice.vat, 'Без НДС')
  assert.equal(invoice.words, 'Всего к оплате: Двести сорок тысяч тенге 00 тиын')
  const two = buildInvoice(
    {
      number: 'x',
      createdAt: '2026-12-04T05:00:00Z',
      buyer: { company: 'a', bin: 'b', address: 'c' },
      rows: [
        row,
        courseInvoiceRow({
          course: 'ЛИРА',
          launch: { code: null, period: '1–5 мая', format: 'очно' },
          seats: 1,
          price: 20000,
          booking: true,
        }),
      ],
    },
    { ...requisites, vat: '16' },
  )
  assert.equal(two.total, '260 000,00')
  assert.equal(two.summary, 'Всего наименований 2, на сумму 260 000,00 KZT')
  assert.match(two.rows[1].name, /^Предоплата \(бронь места\)/)
  assert.equal(two.vat, 'В том числе НДС 16 %: 35 862,07')
})

test('НДС внутри суммы округляется до тиына, половина — вверх', () => {
  assert.equal(vatInside(11600, 16), 1600)
  assert.equal(vatInside(1, 16), 0)
  assert.equal(vatInside(4, 16), 1, '0,55 тиына → 1')
  assert.equal(money(12345678), '123 456,78')
})

test('дело «открылась запись» по резерву из корзины ставится в сделку, а не в лид', async () => {
  const { toBitrix24Todo } = await import('../src/domain/bitrix24.mjs')
  const input = {
    leadId: '901',
    ownerType: 'deal',
    number: 'LP-20261207-CART1',
    course: 'ЛИРА-САПР',
    launch: '12–20 мая, онлайн',
    name: 'Пестриков Сергей',
    phone: '+77011234567',
    email: 's@mail.kz',
    mailed: true,
    now: new Date('2026-12-07T08:00:00Z'),
  }
  const { params } = toBitrix24Todo(input)
  assert.equal(params.ownerTypeId, 2)
  assert.equal(params.ownerId, 901)
  assert.match(params.description, /заказ LP-20261207-CART1/)
  assert.equal(toBitrix24Todo({ ...input, ownerType: undefined }).params.ownerTypeId, 1)
})
