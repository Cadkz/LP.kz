import assert from 'node:assert/strict'
import test from 'node:test'
import {
  paymentComment,
  toBitrix24PaidStage,
  toBitrix24PaymentTodo,
} from '../src/domain/bitrix24Payment.mjs'
import {
  createEpayClient,
  EPAY_PUBLIC_TEST,
  EpayError,
  epayConfig,
  epayPhone,
  makeInvoiceId,
  paymentDescription,
  readPaymentStatus,
  sameSecret,
} from '../src/domain/halykEpay.mjs'

const OWN = {
  HALYK_EPAY_CLIENT_ID: 'L-P.KZ',
  HALYK_EPAY_CLIENT_SECRET: 'secret',
  HALYK_EPAY_TERMINAL_ID: 'term-1',
}

test('настройки: тестовая копия — тестовый терминал банка без настроек, рабочий сайт — выключено', () => {
  assert.deepEqual(epayConfig({ APP_MODE: 'demo' }), {
    mode: 'test',
    ...EPAY_PUBLIC_TEST,
    ownKeys: false,
  })
  assert.equal(epayConfig({}), null)
  assert.equal(epayConfig({ APP_MODE: 'demo', HALYK_EPAY_MODE: 'off' }), null)
})

test('настройки: рабочий режим только со всеми тремя своими ключами', () => {
  assert.equal(epayConfig({ HALYK_EPAY_MODE: 'live' }), null)
  assert.equal(epayConfig({ HALYK_EPAY_MODE: 'live', ...OWN, HALYK_EPAY_TERMINAL_ID: ' ' }), null)
  assert.deepEqual(epayConfig({ HALYK_EPAY_MODE: 'live', ...OWN }), {
    mode: 'live',
    clientId: 'L-P.KZ',
    clientSecret: 'secret',
    terminalId: 'term-1',
    ownKeys: true,
  })
  // Свои ключи в тестовом режиме — свой тестовый терминал.
  // Боевые ключи остаются вписанными, а тест идёт на общем терминале банка.
  assert.equal(epayConfig({ HALYK_EPAY_MODE: 'test', ...OWN }).clientId, 'test')
})

test('номер платежа: только цифры, 15 знаков, дата по Астане', () => {
  const id = makeInvoiceId(new Date('2026-12-11T20:00:00Z'), () => 7)
  assert.equal(id, '261212777777777')
  assert.match(makeInvoiceId(new Date()), /^\d{15}$/)
})

test('описание платежа не длиннее 125 байт, телефон — 11 цифр', () => {
  assert.ok(Buffer.byteLength(paymentDescription('LP-20261211-ABCDE')) <= 125)
  assert.equal(epayPhone('+7 (701) 234-56-78'), '77012345678')
  assert.equal(epayPhone('87012345678'), '77012345678')
  assert.equal(epayPhone('12345'), undefined)
})

test('секрет платежа: совпадение строго, пустой — нет', () => {
  assert.equal(sameSecret('abc', 'abc'), true)
  assert.equal(sameSecret('abc', 'abd'), false)
  assert.equal(sameSecret('abc', 'ab'), false)
  assert.equal(sameSecret('', ''), false)
  assert.equal(sameSecret('abc', undefined), false)
})

const EXPECTED = { amount: 20000, terminalId: 'term-1' }
const tx = (fields) => ({
  resultCode: '100',
  resultMessage: 'success',
  transaction: {
    id: 'tx-1',
    amount: 20000,
    currency: 'KZT',
    terminal: '98120001',
    terminalID: 'term-1',
    cardMask: '440563...5096',
    reference: '123456789012',
    ...fields,
  },
})

test('статус: CHARGE с той же суммой — оплачено, AUTH — блокировка', () => {
  const paid = readPaymentStatus(tx({ statusName: 'CHARGE' }), EXPECTED)
  assert.equal(paid.state, 'paid')
  assert.equal(paid.cardMask, '440563...5096')
  assert.equal(paid.transactionId, 'tx-1')
  assert.equal(readPaymentStatus(tx({ statusName: 'AUTH' }), EXPECTED).state, 'hold')
})

test('статус: не та сумма или терминал — не «оплачено», а «проверить»', () => {
  assert.equal(
    readPaymentStatus(tx({ statusName: 'CHARGE', amount: 100 }), EXPECTED).state,
    'mismatch',
  )
  assert.equal(
    readPaymentStatus(tx({ statusName: 'CHARGE', terminalID: 'other' }), EXPECTED).state,
    'mismatch',
  )
})

test('статус: отказы, возврат, промежуточные и коды без транзакции', () => {
  for (const name of ['FAILED', 'REJECT', '3D', 'CANCEL', 'CANCEL_OLD'])
    assert.equal(readPaymentStatus(tx({ statusName: name }), EXPECTED).state, 'failed')
  assert.equal(readPaymentStatus(tx({ statusName: 'REFUND' }), EXPECTED).state, 'refunded')
  assert.equal(readPaymentStatus(tx({ statusName: 'NEW' }), EXPECTED).state, 'pending')
  assert.equal(readPaymentStatus(tx({ statusName: 'FINGERPRINT' }), EXPECTED).state, 'pending')
  assert.equal(readPaymentStatus({ resultCode: '102' }, EXPECTED).state, 'pending')
  assert.equal(readPaymentStatus({ resultCode: '107' }, EXPECTED).state, 'pending')
  assert.equal(
    readPaymentStatus({ resultCode: '101', transaction: null }, EXPECTED).state,
    'failed',
  )
  assert.equal(readPaymentStatus(null, EXPECTED).state, 'pending')
})

/** Банк-заглушка: запоминает запросы и отвечает по адресу. */
function fakeBank(routes) {
  const calls = []
  const fetch = async (url, init) => {
    calls.push({ url: String(url), init })
    const handler = routes.find(([part]) => String(url).includes(part))
    if (!handler) throw new TypeError('network')
    const [status, body] = handler[1](init)
    return new Response(JSON.stringify(body), { status })
  }
  return { fetch, calls }
}

const CONFIG = { mode: 'test', clientId: 'test', clientSecret: 's', terminalId: 'term-1' }

test('клиент: токен на платёж — форма с номером, суммой, секретом и адресом уведомления', async () => {
  const bank = fakeBank([['/oauth2/token', () => [200, { access_token: 'T', expires_in: 7200 }]]])
  const client = createEpayClient(CONFIG, bank.fetch)
  const auth = await client.paymentToken({
    invoiceId: '261211123456789',
    amount: 20000,
    secretHash: 'h',
    postLink: 'https://lp/api/pay/halyk',
    failurePostLink: 'https://lp/api/pay/halyk',
  })
  assert.equal(auth.access_token, 'T')
  const form = bank.calls[0].init.body
  assert.equal(bank.calls[0].url, 'https://test-epay-oauth.epayment.kz/oauth2/token')
  assert.equal(form.get('invoiceID'), '261211123456789')
  assert.equal(form.get('amount'), '20000')
  assert.equal(form.get('currency'), 'KZT')
  assert.equal(form.get('terminal'), 'term-1')
  assert.equal(form.get('secret_hash'), 'h')
  assert.equal(form.get('postLink'), 'https://lp/api/pay/halyk')
  assert.equal(client.script, 'https://test-epay.epayment.kz/payform/payment-api.js')
})

test('клиент: статус с токеном, ошибки без ключей в тексте', async () => {
  const bank = fakeBank([
    ['/oauth2/token', () => [200, { access_token: 'T' }]],
    ['/check-status/', () => [200, tx({ statusName: 'CHARGE' })]],
  ])
  const client = createEpayClient(CONFIG, bank.fetch)
  const reply = await client.status('261211123456789')
  assert.equal(reply.transaction.statusName, 'CHARGE')
  assert.equal(bank.calls[1].init.headers.Authorization, 'Bearer T')
  assert.match(
    bank.calls[1].url,
    /test-epay-api\.epayment\.kz\/check-status\/payment\/transaction\/261211123456789$/,
  )

  const broken = createEpayClient(CONFIG, fakeBank([['/oauth2/token', () => [401, {}]]]).fetch)
  await assert.rejects(
    () => broken.status('1'),
    (error) => {
      assert.ok(error instanceof EpayError)
      assert.doesNotMatch(error.message, /\bs\b|secret/)
      return true
    },
  )
  const offline = createEpayClient(CONFIG, fakeBank([]).fetch)
  await assert.rejects(() => offline.token(), /нет связи/)
})

const PAYMENT = {
  entity: 'payment',
  idempotencyKey: 'k:paid:261211123456789',
  dealKey: 'k',
  orderNumber: 'LP-20261211-ABCDE',
  state: 'paid',
  amount: 265650,
  invoiceId: '261211123456789',
  cardMask: '440563...5096',
  reference: '123',
  at: '2026-12-11T14:00:00.000Z',
  test: true,
  note: null,
}

test('Битрикс24: запись об оплате в ленте с номером платежа и пометкой теста, дело, стадия', () => {
  const text = paymentComment(PAYMENT)
  assert.match(text, /Оплата картой на сайте, платёж 261211123456789: получено 265\s650 ₸/)
  assert.match(text, /ТЕСТ/)
  assert.match(text, /LP-20261211-ABCDE/)
  const todo = toBitrix24PaymentTodo(PAYMENT, {
    dealId: '42',
    now: new Date('2026-12-11T14:00:00Z'),
  })
  assert.equal(todo.method, 'crm.activity.todo.add')
  assert.equal(todo.params.ownerTypeId, 2)
  assert.equal(todo.params.ownerId, 42)
  assert.match(todo.params.title, /\(261211123456789\)$/)
  assert.doesNotMatch(todo.params.description, /\[b\]/)
  assert.equal(toBitrix24PaidStage(PAYMENT, '42', undefined), null)
  assert.deepEqual(toBitrix24PaidStage(PAYMENT, '42', 'C3:EXECUTING'), {
    method: 'crm.deal.update',
    params: { id: 42, fields: { STAGE_ID: 'C3:EXECUTING' } },
  })
  assert.equal(toBitrix24PaidStage({ ...PAYMENT, state: 'mismatch' }, '42', 'WON'), null)
  assert.match(paymentComment({ ...PAYMENT, state: 'mismatch', test: false }), /не совпала/)
  assert.match(
    paymentComment({ ...PAYMENT, first: true, left: 245_281 }),
    /Осталось оплатить: 245\s281 ₸\. Закрепите места/,
  )
  const rest = paymentComment({ ...PAYMENT, first: false, left: 0 })
  assert.match(rest, /Заказ оплачен полностью/)
  assert.doesNotMatch(rest, /Закрепите|Осталось/)
})

/** Портал-заглушка для отметки об оплате: сделка по ключу заказа, лента и дела в памяти. */
function paymentPortal({ deal = true } = {}) {
  const WEBHOOK = 'https://orient.bitrix24.kz/rest/69/s3cr3tkey123/'
  const comments = []
  const todos = []
  const calls = []
  const ok = (result) => new Response(JSON.stringify({ result }), { status: 200 })
  const fetch = async (url, init) => {
    const method = url.replace(WEBHOOK, '').replace(/\.json$/, '')
    const params = JSON.parse(init.body)
    calls.push(method)
    if (method === 'crm.deal.list') return ok(deal ? [{ ID: '42', ...params.filter }] : [])
    if (method === 'crm.timeline.comment.list') return ok(comments)
    if (method === 'crm.timeline.comment.add') {
      comments.push({ ID: '1', COMMENT: params.fields.COMMENT })
      return ok(1)
    }
    if (method === 'crm.activity.list') return ok(todos)
    if (method === 'crm.activity.todo.add') {
      todos.push({ ID: '7', SUBJECT: params.title })
      return ok({ id: 7 })
    }
    if (method === 'crm.deal.update') return ok(true)
    return ok(null)
  }
  return { WEBHOOK, fetch, comments, todos, calls }
}

test('Битрикс24: оплата в сделке — один раз, даже при повторной доставке; нет сделки — повтор', async () => {
  const { createBitrix24Client } = await import('../src/domain/bitrix24Client.mjs')
  const portal = paymentPortal()
  const client = createBitrix24Client({
    webhookUrl: portal.WEBHOOK,
    fetch: portal.fetch,
    paidStageId: 'C3:EXECUTING',
  })
  assert.deepEqual(await client.deliver(PAYMENT), { status: 'sent', externalId: '42' })
  await client.deliver(PAYMENT)
  assert.equal(portal.comments.length, 1)
  assert.equal(portal.todos.length, 1)
  assert.equal(portal.calls.filter((name) => name === 'crm.deal.update').length, 2)

  const empty = paymentPortal({ deal: false })
  const later = createBitrix24Client({ webhookUrl: empty.WEBHOOK, fetch: empty.fetch })
  await assert.rejects(() => later.deliver(PAYMENT), /сделки заказа ещё нет/)
})

const MARK = {
  ...PAYMENT,
  idempotencyKey: 'k:mark:1',
  amount: 20_000,
  invoiceId: 'отметка 1',
  cardMask: null,
  reference: null,
  manual: { by: 'Антон', method: 'Kaspi', first: true, total: 231_000, left: 211_000, bonus: 0 },
}

test('Битрикс24: отметка менеджера, доплата без дела и стадии, отмена — отдельной записью', async () => {
  const { createBitrix24Client } = await import('../src/domain/bitrix24Client.mjs')
  const portal = paymentPortal()
  const client = createBitrix24Client({
    webhookUrl: portal.WEBHOOK,
    fetch: portal.fetch,
    paidStageId: 'C3:EXECUTING',
  })
  const stages = () => portal.calls.filter((name) => name === 'crm.deal.update').length
  // Сначала отметка 12, потом 1: номер одной не должен приниматься за номер другой.
  await client.deliver({ ...MARK, invoiceId: 'отметка 12' })
  await client.deliver(MARK)
  await client.deliver(MARK)
  assert.equal(portal.comments.length, 2)
  assert.equal(portal.todos.length, 2)
  assert.match(
    portal.comments[1].COMMENT,
    /Kaspi\. Отметил: Антон[\s\S]*Осталось оплатить: 211\s000 ₸/,
  )
  const before = stages()
  const manual = { ...MARK.manual, first: false, left: 0, bonus: 31_000 }
  await client.deliver({ ...MARK, invoiceId: 'отметка 2', manual })
  assert.equal(portal.todos.length, 2)
  assert.equal(stages(), before)
  assert.match(portal.comments[2].COMMENT, /Положено бонусов клиенту: 31\s000 ₸/)
  await client.deliver({
    ...MARK,
    invoiceId: 'отметка 1, отмена',
    state: 'cancelled',
    note: 'не тот заказ',
    manual,
  })
  assert.equal(portal.todos.length, 3)
  assert.equal(stages(), before)
  assert.match(portal.comments[3].COMMENT, /отменена[\s\S]*Причина: не тот заказ/)
})
