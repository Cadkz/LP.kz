import assert from 'node:assert/strict'
import test from 'node:test'
import { createBitrix24Client } from '../src/domain/bitrix24Client.mjs'
import { dealComment, dealTitle, toBitrix24Deal } from '../src/domain/bitrix24Deal.mjs'
import { buildInvoice, missingRequisites, money, vatInside } from '../src/domain/invoice.mjs'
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
  const invoice = buildInvoice(
    {
      number: deal.orderNumber,
      createdAt: '2026-12-03T20:30:00Z',
      buyer: { company: 'ТОО «Ромашка»', bin: '061040001127', address: 'Астана' },
      course: deal.course,
      launch: deal.launch,
      seats: 2,
      total: 240000,
    },
    requisites,
  )
  assert.equal(invoice.title, 'Счёт на оплату № LP-20261204-ABCDE от 4 декабря 2026 г.')
  assert.equal(invoice.rows[0].amount, '240 000,00')
  assert.equal(invoice.rows[0].quantity, 2)
  assert.match(invoice.rows[0].name, /код 2703-RVTb, 1–14 марта 2027, онлайн в Zoom/)
  assert.equal(invoice.vat, 'Без НДС')
  assert.equal(invoice.words, 'Всего к оплате: Двести сорок тысяч тенге 00 тиын')
  const withVat = buildInvoice(
    {
      number: 'x',
      createdAt: '2026-12-04T05:00:00Z',
      buyer: { company: 'a', bin: 'b', address: 'c' },
      course: 'c',
      launch: deal.launch,
      seats: 1,
      total: 116000,
    },
    { ...requisites, vat: '16' },
  )
  assert.equal(withVat.vat, 'В том числе НДС 16 %: 16 000,00')
})

test('НДС внутри суммы округляется до тиына, половина — вверх', () => {
  assert.equal(vatInside(11600, 16), 1600)
  assert.equal(vatInside(1, 16), 0)
  assert.equal(vatInside(4, 16), 1, '0,55 тиына → 1')
  assert.equal(money(12345678), '123 456,78')
})
