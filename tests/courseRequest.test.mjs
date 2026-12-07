import assert from 'node:assert/strict'
import test from 'node:test'
import {
  leadComment,
  leadTitle,
  TEST_MARK,
  toBitrix24Lead,
  toBitrix24Rows,
  toBitrix24Todo,
  todoDeadline,
} from '../src/domain/bitrix24.mjs'
import {
  makeRequestNumber,
  toCrmLead,
  validateFields,
  validateRequest,
} from '../src/domain/courseRequest.mjs'

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e'

const base = {
  idempotencyKey: KEY,
  kind: 'reserve',
  course: 'revit-bazovyy',
  launch: 42,
  name: 'Алия',
  phone: '8 701 123 45 67',
  email: 'Aliya@Mail.kz',
  seats: 2,
  comment: '',
  consent: true,
  page: '/courses/revit-bazovyy',
}

const LAUNCH = {
  id: 42,
  code: '2703-RVTb',
  period: '1–14 марта 2027',
  format: 'онлайн в Zoom',
  price: 120000,
}

test('резерв: телефон и почта приводятся к одному виду, почта обязательна', () => {
  const ok = validateRequest(base)
  assert.equal(ok.ok, true)
  assert.equal(ok.value.phone, '+77011234567')
  assert.equal(ok.value.email, 'aliya@mail.kz')
  assert.equal(ok.value.launch, 42)
  const noMail = validateRequest({ ...base, email: '' })
  assert.equal(noMail.ok, false)
  assert.match(noMail.errors.email, /письмо/)
})

test('корпоративный запуск — от 5 человек и без дат запуска', () => {
  const few = validateRequest({ ...base, kind: 'corporate', seats: 3, email: '' })
  assert.equal(few.ok, false)
  assert.match(few.errors.seats, /от 5/)
  const ok = validateRequest({ ...base, kind: 'corporate', seats: '', email: '' })
  assert.equal(ok.ok, true)
  assert.equal(ok.value.seats, 5)
  assert.equal(ok.value.launch, null)
  const noCourse = validateRequest({
    ...base,
    kind: 'corporate',
    course: null,
    seats: '',
    email: '',
  })
  assert.equal(noCourse.ok, true)
  assert.equal(noCourse.ok && noCourse.value.course, null)
  const signup = validateRequest({ ...base, kind: 'signup', course: null })
  assert.equal(signup.ok, false)
})

test('вопрос: курс не обязателен, текст вопроса обязателен', () => {
  const empty = validateRequest({ ...base, kind: 'question', course: null, email: '' })
  assert.equal(empty.ok, false)
  assert.match(empty.errors.comment, /вопрос/)
  const ok = validateRequest({
    ...base,
    kind: 'question',
    course: null,
    email: '',
    comment: 'Есть ли скидка студентам?',
  })
  assert.equal(ok.ok, true)
  assert.equal(ok.value.seats, null)
})

test('без согласия, с чужим ключом или без курса заявка не принимается', () => {
  assert.equal(validateRequest({ ...base, consent: 'yes' }).ok, false)
  assert.equal(validateRequest({ ...base, idempotencyKey: 'abc' }).ok, false)
  assert.equal(validateRequest({ ...base, course: null }).ok, false)
  assert.equal(validateRequest({ ...base, course: '../admin' }).ok, false)
  assert.equal(validateRequest({ ...base, launch: 'x' }).ok, false)
  assert.equal(validateRequest(null).ok, false)
})

test('проверка в браузере — те же правила полей', () => {
  const checked = validateFields({ kind: 'signup', name: 'А', phone: '123', consent: false })
  assert.equal(checked.ok, false)
  assert.deepEqual(Object.keys(checked.errors).sort(), ['consent', 'name', 'phone'])
})

test('номер заявки — дата по Астане и 5 знаков', () => {
  const number = makeRequestNumber(new Date('2026-12-03T20:00:00Z'), () => 0)
  assert.equal(number, 'LP-20261204-AAAAA')
})

function lead(overrides = {}) {
  const checked = validateRequest({ ...base, ...overrides })
  assert.equal(checked.ok, true)
  return toCrmLead({
    number: 'LP-20261203-K7M2P',
    request: checked.value,
    courseTitle: 'Revit. Базовый курс',
    launch: checked.value.launch ? LAUNCH : null,
    consentAt: '2026-12-03T10:00:00.000Z',
    button: 'Записаться в резерв',
    subscribed: true,
  })
}

test('лид резерва: название, сумма, курс строкой, ключ для сверки', () => {
  const source = lead()
  assert.equal(source.totalKzt, '240000')
  const { method, params } = toBitrix24Lead(source, { test: true })
  const { fields } = params
  assert.equal(method, 'crm.lead.add')
  assert.equal(
    fields.TITLE,
    `${TEST_MARK} · Резерв на курс с сайта l-p.kz: Revit. Базовый курс (LP-20261203-K7M2P)`,
  )
  assert.equal(fields.OPPORTUNITY, '240000')
  assert.equal(fields.ORIGINATOR_ID, 'l-p.kz')
  assert.equal(fields.ORIGIN_ID, KEY)
  assert.deepEqual(fields.EMAIL, [{ VALUE: 'aliya@mail.kz', VALUE_TYPE: 'WORK' }])
  assert.match(fields.COMMENTS, /Запуск: 1–14 марта 2027, онлайн в Zoom, код 2703-RVTb/)
  assert.match(fields.COMMENTS, /Мест: 2, итого 240/)
  assert.match(fields.COMMENTS, /сайт пришлёт ему письмо/)
  assert.deepEqual(toBitrix24Rows(source), [
    {
      PRODUCT_ID: 0,
      PRODUCT_NAME: 'Revit. Базовый курс (2703-RVTb, 1–14 марта 2027)',
      PRICE: '120000',
      QUANTITY: 2,
      MEASURE_CODE: 796,
      MEASURE_NAME: 'шт',
    },
  ])
})

test('корпоративный лид без суммы, вопрос без строк курса', () => {
  const corporate = lead({ kind: 'corporate', seats: 8, company: 'ТОО Проект', email: '' })
  assert.equal(corporate.totalKzt, '0')
  const fields = toBitrix24Lead(corporate).params.fields
  assert.equal(fields.OPPORTUNITY, undefined)
  assert.equal(fields.COMPANY_TITLE, 'ТОО Проект')
  assert.match(fields.COMMENTS, /Человек в группе: 8/)
  assert.equal(toBitrix24Rows(corporate)[0]?.PRICE, '0')
  const question = lead({ kind: 'question', email: '', comment: 'Будет ли запись?' })
  assert.deepEqual(toBitrix24Rows(question), [])
  assert.match(leadComment(question), /Вопрос клиента:\nБудет ли запись\?/)
  assert.match(leadTitle(question), /^Вопрос с сайта l-p\.kz: Revit/)
})

test('дело менеджеру: ближайшие 10:00 по Астане, в лиде, с пометкой о письме', () => {
  assert.equal(todoDeadline(new Date('2026-12-03T20:00:00Z')), '2026-12-04T10:00:00+05:00')
  assert.equal(todoDeadline(new Date('2026-12-03T05:00:00Z')), '2026-12-04T10:00:00+05:00')
  assert.equal(todoDeadline(new Date('2026-12-03T04:00:00Z')), '2026-12-03T10:00:00+05:00')
  const { method, params } = toBitrix24Todo({
    leadId: '259',
    number: 'LP-1',
    course: 'Revit',
    launch: '1–14 марта',
    name: 'Алия',
    phone: '+77011234567',
    email: 'a@b.kz',
    mailed: true,
    now: new Date('2026-12-03T05:00:00Z'),
    responsibleId: '69',
  })
  assert.equal(method, 'crm.activity.todo.add')
  assert.equal(params.ownerTypeId, 1)
  assert.equal(params.ownerId, 259)
  assert.equal(params.responsibleId, 69)
  assert.equal(params.deadline, '2026-12-04T10:00:00+05:00')
  assert.match(params.description, /отправил клиенту письмо/)
})
