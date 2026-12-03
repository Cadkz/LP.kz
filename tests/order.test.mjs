import assert from 'node:assert/strict'
import test from 'node:test'
import { amountWords, numberWords } from '../src/domain/amountWords.mjs'
import { normalizeBin } from '../src/domain/bin.mjs'
import {
  makeOrderNumber,
  orderTotal,
  paymentMethods,
  readOrderLaunch,
  validateOrder,
  validateOrderFields,
} from '../src/domain/order.mjs'

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e'
const LIMITS = { installment: true, seatsMax: 50 }

const person = {
  idempotencyKey: KEY,
  launch: 42,
  seats: 2,
  buyer: {
    type: 'person',
    name: 'Пестриков Сергей',
    phone: '8 701 123 45 67',
    email: 'Sergey@Mail.kz',
  },
  listeners: [
    { self: true },
    { name: 'Иванова Алия Маратовна', phone: '+7 702 000 11 22', email: 'aliya@mail.kz' },
  ],
  payment: 'kaspi-credit',
  comment: '',
  consent: true,
  expectedTotal: 240000,
  page: '/courses/revit',
}

const company = {
  ...person,
  seats: 1,
  buyer: {
    type: 'company',
    name: 'Бухгалтерия',
    phone: '87172571100',
    email: 'buh@firma.kz',
    company: 'ТОО «Лайн-Практик»',
    bin: '061040001127',
    address: 'г. Астана, ул. Пушкина, 6/1',
  },
  listeners: [{ name: 'Сериков Арман', phone: '87011112233', email: 'arman@firma.kz' }],
  payment: 'invoice',
}

test('БИН: 12 цифр и контрольная цифра', () => {
  assert.equal(normalizeBin('061040001127'), '061040001127')
  assert.equal(normalizeBin('0610 4000 1127'), '061040001127')
  assert.equal(normalizeBin('061040001128'), null, 'опечатка в последней цифре')
  assert.equal(normalizeBin('06104000112'), null, '11 цифр')
  assert.equal(normalizeBin(61040001127), null)
})

test('сумма прописью: род, падежи, тиыны', () => {
  assert.equal(numberWords(120000), 'сто двадцать тысяч')
  assert.equal(numberWords(1), 'один')
  assert.equal(numberWords(2001), 'две тысячи один')
  assert.equal(numberWords(21000), 'двадцать одна тысяча')
  assert.equal(numberWords(11000), 'одиннадцать тысяч')
  assert.equal(numberWords(1_542_314), 'один миллион пятьсот сорок две тысячи триста четырнадцать')
  assert.equal(amountWords(24000050), 'Двести сорок тысяч тенге 50 тиын')
  assert.equal(amountWords(0), 'Ноль тенге 00 тиын')
})

test('способы оплаты по ТЗ: физлицу — Kaspi и карта, рассрочка только если есть; юрлицу — счёт и карта', () => {
  assert.deepEqual(paymentMethods('person', true), ['kaspi', 'kaspi-credit', 'card'])
  assert.deepEqual(paymentMethods('person', false), ['kaspi', 'card'])
  assert.deepEqual(paymentMethods('company', true), ['invoice', 'card'])
})

test('заказ физлица: «это я» берёт данные покупателя, телефоны и почта приводятся к одному виду', () => {
  const checked = validateOrder(person, LIMITS)
  assert.equal(checked.ok, true)
  if (!checked.ok) return
  const { value } = checked
  assert.equal(value.buyer.phone, '+77011234567')
  assert.equal(value.buyer.email, 'sergey@mail.kz')
  assert.deepEqual(value.listeners[0], {
    self: true,
    name: 'Пестриков Сергей',
    phone: '+77011234567',
    email: 'sergey@mail.kz',
  })
  assert.equal(value.listeners[1].phone, '+77020001122')
  assert.equal(value.buyer.company, '')
})

test('слушателей столько же, сколько мест; у каждого ФИО, телефон и почта', () => {
  const fewer = validateOrderFields({ ...person, seats: 3 }, LIMITS)
  assert.equal(fewer.ok, false)
  assert.ok(!fewer.ok && fewer.errors.listeners)
  const bad = validateOrderFields(
    { ...person, listeners: [{ self: true }, { name: 'Алия', phone: '1', email: 'x' }] },
    LIMITS,
  )
  assert.ok(!bad.ok)
  assert.ok(!bad.ok && bad.errors['listeners.1.name'])
  assert.ok(!bad.ok && bad.errors['listeners.1.phone'])
  assert.ok(!bad.ok && bad.errors['listeners.1.email'])
})

test('«это я» только у первого слушателя физлица', () => {
  const checked = validateOrderFields(
    { ...company, listeners: [{ self: true }] },
    { ...LIMITS, installment: false },
  )
  assert.ok(!checked.ok && checked.errors['listeners.0.name'])
})

test('организация: БИН с контрольной цифрой, адрес, способ оплаты из своего списка', () => {
  assert.equal(validateOrder(company, LIMITS).ok, true)
  const wrongBin = validateOrderFields(
    { ...company, buyer: { ...company.buyer, bin: '1234' } },
    LIMITS,
  )
  assert.ok(!wrongBin.ok && wrongBin.errors['buyer.bin'])
  const kaspi = validateOrderFields({ ...company, payment: 'kaspi' }, LIMITS)
  assert.ok(!kaspi.ok && kaspi.errors.payment)
  const noAddress = validateOrderFields(
    { ...company, buyer: { ...company.buyer, address: '' } },
    LIMITS,
  )
  assert.ok(!noAddress.ok && noAddress.errors['buyer.address'])
})

test('рассрочка Kaspi недоступна, если у курса её нет; места не больше, чем в группе', () => {
  const noCredit = validateOrderFields(person, { installment: false, seatsMax: 50 })
  assert.ok(!noCredit.ok && noCredit.errors.payment)
  const full = validateOrderFields(person, { installment: true, seatsMax: 1 })
  assert.ok(!full.ok && full.errors.seats)
})

test('без согласия с офертой и без ключа формы заказ не принимается', () => {
  assert.ok(!validateOrderFields({ ...person, consent: false }, LIMITS).ok)
  const noKey = readOrderLaunch({ ...person, idempotencyKey: 'x' })
  assert.ok(!noKey.ok && noKey.errors.form)
  const noLaunch = readOrderLaunch({ ...person, launch: 'abc' })
  assert.ok(!noLaunch.ok && noLaunch.errors.form)
})

test('сумма и номер заказа', () => {
  assert.equal(orderTotal(120000, 3), 360000)
  const number = makeOrderNumber(new Date('2026-12-03T20:00:00Z'), () => 0)
  assert.equal(number, 'LP-20261204-AAAAA', 'дата по Астане')
})
