import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ORDER_CONSENT_VERSION } from '../src/domain/order.mjs'
import {
  lateFee,
  newRefundRules,
  orderRefundTerms,
  refundBrief,
  refundHint,
  refundShort,
  refundTerms,
  refundUntil,
  workdaysText,
} from '../src/domain/refundRules.mjs'

const plain = (text) => text.replace(/\u00a0|\u202f/g, ' ')
const all = (input) => plain(refundTerms(input).join(' '))
const course = { title: 'Revit', start: '2027-01-18', price: 200_000 }
const base = { courses: [course], days: 5, paid: 200_000, booking: false, today: '2026-12-30' }

test('последний день полного возврата: рабочие дни без выходных и праздников', () => {
  assert.equal(refundUntil('2027-01-18', 5), '2027-01-11')
  // 1–4 января — Новый год с переносом, 7 января — Рождество.
  assert.equal(refundUntil('2027-01-11', 5), '2026-12-30')
  // 8 марта и 15 марта (День Конституции).
  assert.equal(refundUntil('2027-03-16', 5), '2027-03-05')
  // Наурыз 21–23 марта, воскресенье переносится на 24-е.
  assert.equal(refundUntil('2027-03-29', 5), '2027-03-17')
  assert.equal(refundUntil('2027-02-01', 0), '2027-02-01')
})

test('30 августа — рабочий день, 15 марта 2026 года праздником не было', () => {
  assert.equal(refundUntil('2027-08-31', 1), '2027-08-30')
  assert.equal(refundUntil('2026-03-17', 1), '2026-03-16')
})

test('склонение и правило одной строкой', () => {
  assert.equal(workdaysText(1), '1 рабочий день')
  assert.equal(workdaysText(1, 'less'), '1 рабочего дня')
  assert.equal(workdaysText(3), '3 рабочих дня')
  assert.equal(workdaysText(5), '5 рабочих дней')
  assert.match(refundShort(5), /за 5 рабочих дней .*вернём всё.*20 % цены курса/)
})

test('условия до оплаты: дата, удержание и бронь, которая не вернётся', () => {
  const full = all(base)
  assert.match(full, /До 11 января 2027 включительно вернём всё, что вы оплатили\./)
  assert.match(full, /за вычетом 20 % цены курса \(это 40 000 ₸\)/)
  assert.doesNotMatch(full, /Доплачивать/)
  const booking = all({ ...base, paid: 20_000, booking: true })
  assert.match(booking, /вернём всё, вместе с бронью/)
  assert.match(booking, /не вернётся: она меньше этой суммы\. Доплачивать не нужно/)
  // Дешёвый курс: удержание меньше брони, часть вернётся.
  const cheap = all({
    ...base,
    courses: [{ ...course, price: 60_000 }],
    paid: 20_000,
    booking: true,
  })
  assert.doesNotMatch(cheap, /не вернётся/)
  assert.match(cheap, /12 000 ₸/)
})

test('срок прошёл — полный возврат не обещаем; курсов несколько — дата у каждого', () => {
  const late = all({ ...base, today: '2027-01-12' })
  assert.match(late, /До старта меньше 5 рабочих дней/)
  assert.doesNotMatch(late, /вернём всё, что/)
  const two = all({
    ...base,
    courses: [course, { title: 'SCAD', start: '2027-01-11', price: 100_000 }],
    today: '2026-12-31',
  })
  assert.match(two, /«Revit» — до 11 января 2027 включительно; «SCAD» — срок уже прошёл/)
  assert.deepEqual(refundTerms({ ...base, courses: [] }), [])
})

test('прежние заказы — по прежним правилам', () => {
  assert.equal(newRefundRules(ORDER_CONSENT_VERSION), true)
  assert.equal(newRefundRules('lp-order-2026-12-28'), false)
  assert.equal(newRefundRules(null), false)
  assert.deepEqual(orderRefundTerms({ ...base, version: 'lp-order-2026-12-28' }), [])
  assert.equal(orderRefundTerms({ ...base, version: ORDER_CONSENT_VERSION }).length, 3)
  // Курс уже начался — обещать нечего.
  assert.deepEqual(
    orderRefundTerms({ ...base, version: ORDER_CONSENT_VERSION, today: '2027-01-18' }),
    [],
  )
})

test('подсказка менеджеру: сколько удержать и вернуть', () => {
  const hint = (extra) =>
    plain(
      refundHint({ ...course, days: 5, paid: 200_000, version: ORDER_CONSENT_VERSION, ...extra }),
    )
  assert.equal(lateFee(265_281), 53_056)
  assert.match(hint({ today: '2027-01-11' }), /вернуть всё/)
  assert.match(hint({ today: '2027-01-12' }), /удержать 40 000 ₸, вернуть 160 000 ₸/)
  assert.match(
    hint({ today: '2027-01-12', paid: 20_000 }),
    /возвращать нечего и доплаты не просить/,
  )
  assert.match(hint({ today: '2027-01-18' }), /курс уже начался/)
  assert.match(hint({ today: '2027-01-12', version: 'lp-order-2026-12-28' }), /прежним правилам/)
})

test('коротко над кнопкой: срок, удержание суммой, бронь не вернётся', () => {
  // Пробелы в суммах — неразрывные.
  const brief = (/** @type {Parameters<typeof refundBrief>[0]} */ input) =>
    refundBrief(input)?.replace(/\s/g, ' ') ?? null
  assert.equal(
    brief(base),
    'До 11 января 2027 включительно вернём всё. Позже — перенос или возврат за вычетом 20 % (удержим 40 000 ₸).',
  )
  assert.match(
    brief({ ...base, paid: 20_000, booking: true }),
    /Позже — перенос, бронь не вернётся\.$/,
  )
  assert.equal(
    brief({ ...base, today: '2027-01-12' }),
    'При отказе — перенос или возврат за вычетом 20 % (удержим 40 000 ₸).',
  )
  const two = { ...base, courses: [course, { title: 'SCAD', start: '2027-01-11', price: 100_000 }] }
  assert.match(brief(two), /у каждого курса свой срок.*20 % цены курса\.$/)
  assert.equal(brief({ ...base, courses: [] }), null)
})
