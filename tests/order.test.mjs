import assert from 'node:assert/strict'
import test from 'node:test'
import { amountWords, numberWords } from '../src/domain/amountWords.mjs'
import { normalizeBin } from '../src/domain/bin.mjs'
import {
  cartMethods,
  readCartHead,
  validateCartFields,
  validateCartOrder,
} from '../src/domain/cartOrder.mjs'
import { makeOrderNumber, orderConsent } from '../src/domain/order.mjs'

const KEY = '0f8fad5b-d9cb-469f-a165-70867728950e'
const RULE = { months: 12, markup: 0 }
/** Строки из базы: оплата сразу (2 места, бронь есть), резерв. */
const LINES = [
  { path: 'pay', price: 120000, seatsMax: 50, installment: RULE, bookingFee: 10000 },
  { path: 'reserve', price: 98600, seatsMax: 50, installment: null, bookingFee: null },
]
const NO_CREDIT = [{ ...LINES[0], installment: null }, LINES[1]]

const person = {
  idempotencyKey: KEY,
  items: [
    {
      course: 'revit-bazovyy',
      launch: 42,
      seats: 2,
      mode: 'booking',
      listeners: [
        { self: true },
        { name: 'Иванова Алия Маратовна', phone: '+7 702 000 11 22', email: 'aliya@mail.kz' },
      ],
    },
    { course: 'autocad-2d', launch: 77, seats: 3, mode: 'full', listeners: [] },
  ],
  buyer: {
    type: 'person',
    name: 'Пестриков Сергей',
    phone: '8 701 123 45 67',
    email: 'Sergey@Mail.kz',
  },
  payment: 'kaspi-credit',
  comment: '',
  consent: true,
  expected: { payNow: 20000, total: 240000 },
  page: '/cart',
}

const company = {
  ...person,
  items: [
    {
      course: 'revit-bazovyy',
      launch: 42,
      seats: 1,
      mode: 'full',
      listeners: [{ name: 'Сериков Арман', phone: '87011112233', email: 'arman@firma.kz' }],
    },
    person.items[1],
  ],
  buyer: {
    type: 'company',
    name: 'Бухгалтерия',
    phone: '87172571100',
    email: 'buh@firma.kz',
    company: 'ТОО «Лайн-Практик»',
    bin: '061040001127',
    address: 'г. Астана, ул. Пушкина, 6/1',
  },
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

test('способы оплаты: физлицу — карта и Kaspi, рассрочка если есть у курса; юрлицу — счёт и карта; без оплаты — «none»', () => {
  assert.deepEqual(cartMethods('person', LINES), ['card', 'kaspi', 'kaspi-credit'])
  assert.deepEqual(cartMethods('person', NO_CREDIT), ['card', 'kaspi'])
  assert.deepEqual(cartMethods('company', LINES), ['invoice', 'card'])
  assert.deepEqual(cartMethods('person', [LINES[1]]), ['none'])
})

test('заказ физлица: «я сам(а)» берёт данные покупателя, телефоны и почта к одному виду, у резерва слушателей нет', () => {
  const checked = validateCartOrder(person, LINES)
  assert.equal(checked.ok, true)
  if (!checked.ok) return
  const { value } = checked
  assert.equal(value.buyer.phone, '+77011234567')
  assert.equal(value.buyer.email, 'sergey@mail.kz')
  assert.deepEqual(value.items[0].listeners[0], {
    self: true,
    name: 'Пестриков Сергей',
    phone: '+77011234567',
    email: 'sergey@mail.kz',
  })
  assert.equal(value.items[0].listeners[1].phone, '+77020001122')
  // Рассрочка Kaspi сама делит сумму — бронь к ней не добавляется (14.12), строка целиком.
  assert.equal(value.items[0].mode, 'full')
  assert.equal(value.entries[0].mode, 'full')
  assert.deepEqual(value.items[1], { seats: 3, mode: 'full', listeners: [] })
  assert.deepEqual(value.expected, { payNow: 20000, total: 240000 })
  assert.equal(value.entries[0].course, 'revit-bazovyy')
})

test('бронь — только у частного лица и не в рассрочку (14.12)', () => {
  const card = validateCartOrder({ ...person, payment: 'card' }, LINES)
  assert.ok(card.ok && card.value.items[0].mode === 'booking')
  const kaspi = validateCartOrder({ ...person, payment: 'kaspi' }, LINES)
  assert.ok(kaspi.ok && kaspi.value.items[0].mode === 'booking')
  const firm = validateCartOrder(
    { ...company, items: [{ ...company.items[0], mode: 'booking' }, company.items[1]] },
    LINES,
  )
  assert.ok(firm.ok && firm.value.items[0].mode === 'full')
})

test('слушателей столько же, сколько мест; у каждого ФИО, телефон и почта', () => {
  const fewer = validateCartFields(
    { ...person, items: [{ ...person.items[0], seats: 3 }, person.items[1]] },
    LINES,
  )
  assert.ok(!fewer.ok && fewer.errors['items.0.listeners'])
  const bad = validateCartFields(
    {
      ...person,
      items: [
        {
          ...person.items[0],
          listeners: [{ self: true }, { name: 'Алия', phone: '1', email: 'x' }],
        },
        person.items[1],
      ],
    },
    LINES,
  )
  assert.ok(!bad.ok)
  assert.ok(!bad.ok && bad.errors['items.0.listeners.1.name'])
  assert.ok(!bad.ok && bad.errors['items.0.listeners.1.phone'])
  assert.ok(!bad.ok && bad.errors['items.0.listeners.1.email'])
})

test('организация: для счёта нужно только число мест, сотрудники — после оплаты', () => {
  const checked = validateCartOrder(
    { ...company, items: [{ ...company.items[0], seats: 4, listeners: [] }, company.items[1]] },
    LINES,
  )
  assert.ok(checked.ok)
  assert.equal(checked.value.items[0].seats, 4)
  assert.deepEqual(checked.value.items[0].listeners, [])
})

test('организация: БИН с контрольной цифрой, адрес, способ оплаты из своего списка', () => {
  assert.equal(validateCartOrder(company, LINES).ok, true)
  const wrongBin = validateCartFields(
    { ...company, buyer: { ...company.buyer, bin: '1234' } },
    LINES,
  )
  assert.ok(!wrongBin.ok && wrongBin.errors['buyer.bin'])
  const kaspi = validateCartFields({ ...company, payment: 'kaspi' }, LINES)
  assert.ok(!kaspi.ok && kaspi.errors.payment)
  const noAddress = validateCartFields(
    { ...company, buyer: { ...company.buyer, address: '' } },
    LINES,
  )
  assert.ok(!noAddress.ok && noAddress.errors['buyer.address'])
})

test('рассрочки нет у курсов — нельзя; места не больше, чем в группе; бронь только где она есть', () => {
  const noCredit = validateCartFields(person, NO_CREDIT)
  assert.ok(!noCredit.ok && noCredit.errors.payment)
  const full = validateCartFields(person, [{ ...LINES[0], seatsMax: 1 }, LINES[1]])
  assert.ok(!full.ok && full.errors['items.0.seats'])
  const noBooking = validateCartOrder(person, [{ ...LINES[0], bookingFee: null }, LINES[1]])
  assert.ok(noBooking.ok && noBooking.value.items[0].mode === 'full')
})

test('без согласия, без ключа формы и с повтором курса заказ не принимается', () => {
  assert.ok(!validateCartFields({ ...person, consent: false }, LINES).ok)
  const noKey = readCartHead({ ...person, idempotencyKey: 'x' })
  assert.ok(!noKey.ok && noKey.errors.form)
  const empty = readCartHead({ ...person, items: [] })
  assert.ok(!empty.ok && empty.errors.form)
  const twice = readCartHead({ ...person, items: [person.items[0], person.items[0]] })
  assert.ok(!twice.ok && twice.errors.form)
  const badSlug = readCartHead({ ...person, items: [{ ...person.items[0], course: '../x' }] })
  assert.ok(!badSlug.ok)
})

test('номер заказа', () => {
  const number = makeOrderNumber(new Date('2026-12-03T20:00:00Z'), () => 0)
  assert.equal(number, 'LP-20261204-AAAAA', 'дата по Астане')
})

test('согласие: за оплату — с офертой, заявка без оплаты — только на данные, версии разные', () => {
  assert.match(orderConsent(true).text, /оферту.*правила возврата.*персональных данных/)
  assert.doesNotMatch(orderConsent(false).text, /оферт/)
  assert.notEqual(orderConsent(true).version, orderConsent(false).version)
  const line = { price: null, seatsMax: 50, installment: null, bookingFee: null }
  const errorFor = (path) => {
    const result = validateCartFields({}, [{ ...line, path }])
    return result.ok ? '' : result.errors.consent
  }
  assert.match(errorFor('pay'), /офертой/)
  assert.doesNotMatch(errorFor('reserve'), /оферт/)
})
