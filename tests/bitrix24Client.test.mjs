import assert from 'node:assert/strict'
import test from 'node:test'
import {
  Bitrix24Error,
  createBitrix24Client,
  parseWebhookUrl,
} from '../src/domain/bitrix24Client.mjs'
import { AmbiguousDeliveryError, attemptDelivery, MAX_ATTEMPTS } from '../src/domain/outbox.mjs'

const WEBHOOK = 'https://orient.bitrix24.kz/rest/69/s3cr3tkey123/'
const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e'
const NOW = new Date('2026-12-03T10:00:00Z')

const lead = {
  idempotencyKey: KEY,
  orderNumber: 'LP-20261203-ABCDE',
  kind: 'reserve',
  kindLabel: 'Резерв на курс',
  course: 'Revit. Базовый курс',
  launch: { code: '2703-RVTb', period: '1–14 марта', format: 'онлайн в Zoom', price: 120000 },
  seats: 1,
  contact: { name: 'Алия', phone: '+77011234567', email: 'a@b.kz' },
  company: null,
  comment: null,
  subscribed: true,
  consent: { accepted: true, at: NOW.toISOString(), version: 'v1' },
  source: { button: 'Записаться в резерв', page: '/courses/revit' },
  totalKzt: '120000',
}

/** Подставной портал: лиды и дела в памяти, журнал вызовов. Методы можно переопределить. */
function fakePortal(handlers = {}) {
  const leads = []
  const todos = []
  const calls = []
  const ok = (result) => new Response(JSON.stringify({ result }), { status: 200 })
  const fetch = async (url, init) => {
    const method = url.replace(WEBHOOK, '').replace(/\.json$/, '')
    const params = JSON.parse(init.body)
    calls.push({ url, method, params })
    if (handlers[method]) return handlers[method](params, leads)
    if (method === 'crm.lead.list')
      return ok(leads.filter((row) => row.ORIGIN_ID === params.filter.ORIGIN_ID))
    if (method === 'crm.lead.add') {
      const id = String(100 + leads.length)
      leads.push({ ID: id, ...params.fields, rows: [] })
      return ok(Number(id))
    }
    if (method === 'crm.lead.productrows.set') {
      const row = leads.find((item) => item.ID === params.id)
      row.rows = params.rows
      return ok(true)
    }
    if (method === 'crm.activity.list')
      return ok(todos.filter((t) => t.OWNER_ID === params.filter.OWNER_ID))
    if (method === 'crm.activity.todo.add') {
      const id = 500 + todos.length
      todos.push({ ID: String(id), OWNER_ID: params.ownerId, SUBJECT: params.title })
      return ok({ id })
    }
    return new Response(JSON.stringify({ error: 'ERROR_METHOD_NOT_FOUND' }), { status: 404 })
  }
  return { fetch, leads, todos, calls }
}

test('адрес вебхука: только https и /rest/<id>/<ключ>/, наружу — домен без ключа', () => {
  assert.deepEqual(parseWebhookUrl(WEBHOOK.slice(0, -1)), {
    base: WEBHOOK,
    host: 'orient.bitrix24.kz',
    userId: '69',
  })
  assert.equal(parseWebhookUrl('http://orient.bitrix24.kz/rest/69/key/'), null)
  assert.equal(parseWebhookUrl(''), null)
})

test('лид: создаётся со строкой курса, повтор находит его по ключу и не создаёт второй', async () => {
  const portal = fakePortal()
  const client = createBitrix24Client({ webhookUrl: WEBHOOK, fetch: portal.fetch })
  const first = await client.deliver(lead)
  assert.deepEqual(first, { status: 'sent', externalId: '100' })
  assert.equal(portal.leads[0].rows[0].PRICE, '120000')
  const again = await client.deliver(lead)
  assert.equal(again.externalId, '100')
  assert.equal(portal.leads.length, 1)
})

test('обрыв связи — неясный итог: очередь сначала ищет лид, а не создаёт второй', async () => {
  const portal = fakePortal()
  const client = createBitrix24Client({ webhookUrl: WEBHOOK, fetch: portal.fetch })
  await client.deliver(lead)
  const broken = createBitrix24Client({
    webhookUrl: WEBHOOK,
    fetch: async () => {
      throw new TypeError('fetch failed')
    },
  })
  const failed = await attemptDelivery({ snapshot: lead, attempts: 0 }, broken, NOW)
  assert.equal(failed.state, 'failed')
  assert.equal(failed.ambiguous, true)
  const retried = await attemptDelivery(
    { snapshot: lead, attempts: 1, ambiguous: true },
    client,
    NOW,
  )
  assert.equal(retried.state, 'sent')
  assert.equal(retried.externalId, '100')
  assert.equal(portal.leads.length, 1)
})

test('ошибка портала — понятный текст без адреса вебхука, после 5 попыток — «dead»', async () => {
  const portal = fakePortal({
    'crm.lead.add': () =>
      new Response(
        JSON.stringify({ error: 'ACCESS_DENIED', error_description: `нет прав ${WEBHOOK}` }),
        { status: 401 },
      ),
  })
  const client = createBitrix24Client({ webhookUrl: WEBHOOK, fetch: portal.fetch })
  await assert.rejects(client.deliver(lead), (error) => {
    assert.ok(error instanceof Bitrix24Error)
    assert.ok(!(error instanceof AmbiguousDeliveryError))
    assert.doesNotMatch(error.message, /s3cr3t/)
    return true
  })
  const last = await attemptDelivery({ snapshot: lead, attempts: MAX_ATTEMPTS - 1 }, client, NOW)
  assert.equal(last.state, 'dead')
})

test('тестовая копия: лид с пометкой «ТЕСТ сайта», ответственный из настроек', async () => {
  const portal = fakePortal()
  const client = createBitrix24Client({
    webhookUrl: WEBHOOK,
    fetch: portal.fetch,
    test: true,
    responsibleId: '69',
  })
  await client.deliver(lead)
  assert.match(portal.leads[0].TITLE, /^ТЕСТ сайта · Резерв на курс/)
  assert.equal(portal.leads[0].ASSIGNED_BY_ID, '69')
})

test('дело «открылась запись»: ставится в лиде один раз, повтор находит уже поставленное', async () => {
  const portal = fakePortal()
  const client = createBitrix24Client({ webhookUrl: WEBHOOK, fetch: portal.fetch })
  const input = {
    leadId: '100',
    number: 'LP-1',
    course: 'Revit',
    launch: '1–14 марта, онлайн в Zoom',
    name: 'Алия',
    phone: '+77011234567',
    email: 'a@b.kz',
    mailed: false,
    now: NOW,
  }
  assert.equal(await client.addOpenedTodo(input), '500')
  assert.equal(await client.addOpenedTodo(input), '500')
  assert.equal(portal.todos.length, 1)
  assert.match(portal.todos[0].SUBJECT, /^Открылась запись на курс/)
})

test('заявка из чата с Лайни: название по собранному, выжимка, переписка в ленту лида один раз', async () => {
  const { leadTitle, leadComment, dialogText } = await import('../src/domain/bitrix24.mjs')
  const lead = {
    idempotencyKey: 'k-chat',
    orderNumber: 'LP-20261211-AAAAA',
    kind: 'question',
    kindLabel: 'Вопрос из чата с Лайни',
    course: null,
    launch: null,
    seats: null,
    contact: { name: 'Айгерим', phone: '+77011234567' },
    company: null,
    comment: null,
    subscribed: false,
    consent: { accepted: true, at: '2026-12-11T10:00:00Z', version: 'v' },
    source: { button: 'Чат с Лайни: передать менеджеру', page: '/' },
    totalKzt: '0',
    chat: {
      summary: [
        { title: 'Курс', value: 'Revit с нуля' },
        { title: 'Сколько человек', value: '8' },
      ],
      messages: [
        { role: 'user', content: 'Нужно обучить 8 человек [Revit]' },
        { role: 'assistant', content: 'Соберём группу.' },
      ],
    },
  }
  assert.equal(leadTitle(lead), 'Чат с Лайни на сайте l-p.kz: Revit с нуля (LP-20261211-AAAAA)')
  assert.match(
    leadComment(lead),
    /собрала Лайни в чате\):\n— Курс: Revit с нуля\n— Сколько человек: 8/,
  )
  assert.match(leadComment(lead), /Переписка с Лайни — в ленте лида справа/)
  assert.match(dialogText(lead), /\[b\]Клиент:\[\/b\] Нужно обучить 8 человек \(Revit\)/)
  assert.equal(dialogText({ ...lead, chat: undefined }), '')
})
