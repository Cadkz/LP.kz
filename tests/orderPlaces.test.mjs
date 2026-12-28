import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bonusAccount, spentBonus } from '../src/domain/bonusAccount.mjs'
import { INSTALLMENT_DEFAULTS } from '../src/domain/cart.mjs'
import {
  bonusDue,
  orderMoney,
  placeHeld,
  refundable,
  refundError,
} from '../src/domain/orderMoney.mjs'
import { pickSeats, refusedAll, seatList, seatPlan, waivedBy } from '../src/domain/orderPlaces.mjs'

const NOTHING = { marked: 0, refunded: false, closed: false }
const order = { total: 231_000, rest: 211_000, payment: 'kaspi', payNow: 20_000 }
const refund = (amount, place, extra = {}) => ({
  amount,
  place,
  method: 'kaspi',
  waived: 0,
  ...extra,
})

test('возврат части: отказался — место свободно и доплаты не ждём, расходы остались у центра', () => {
  const paid = { ...NOTHING, marked: 231_000 }
  const left = orderMoney(order, { ...paid, refunds: [refund(200_000, 'leave')], left: true })
  assert.deepEqual(left, { received: 31_000, leftToPay: 0, moneyState: 'refunded' })
  assert.equal(placeHeld(left), false)
  // Отказ по брони: остаток тоже больше не ждём.
  const booked = orderMoney(order, {
    ...NOTHING,
    marked: 20_000,
    refunds: [refund(15_000, 'leave', { waived: 211_000 })],
    left: true,
  })
  assert.deepEqual(booked, { received: 5_000, leftToPay: 0, moneyState: 'refunded' })
})

test('возврат части: учится дальше — заказ остаётся оплаченным, остаток не растёт', () => {
  const paid = orderMoney(order, {
    ...NOTHING,
    marked: 231_000,
    refunds: [refund(30_000, 'keep')],
  })
  assert.deepEqual(paid, { received: 201_000, leftToPay: 0, moneyState: 'paid' })
  assert.equal(placeHeld(paid), true)
  const booked = orderMoney(order, {
    ...NOTHING,
    marked: 50_000,
    refunds: [refund(10_000, 'keep')],
  })
  assert.deepEqual(booked, { received: 40_000, leftToPay: 181_000, moneyState: 'partial' })
  // Клиент заплатил дважды: вернули лишнее — заказ снова «оплачен», а не «проверить».
  const twice = { ...NOTHING, marked: 462_000 }
  assert.equal(orderMoney(order, twice).moneyState, 'check')
  assert.equal(
    orderMoney(order, { ...twice, refunds: [refund(231_000, 'keep')] }).moneyState,
    'paid',
  )
})

test('возврат: заплатит заново — остаток вернулся', () => {
  const again = orderMoney(order, {
    ...NOTHING,
    marked: 20_000,
    refunds: [refund(20_000, 'again')],
  })
  assert.deepEqual(again, { received: 0, leftToPay: 231_000, moneyState: 'refunded' })
})

test('возврат на карту: банк уже вычел сумму из оплаты картой, второй раз не вычитаем', () => {
  const card = { ...order, payment: 'card', paymentState: 'paid', paidAmount: 131_000 }
  const back = [refund(100_000, 'keep', { method: 'card' })]
  assert.deepEqual(orderMoney(card, { ...NOTHING, refunds: back }), {
    received: 131_000,
    leftToPay: 0,
    moneyState: 'paid',
  })
  // Банк сообщил сам, менеджер ещё не решил, что с местом: клиент не должник.
  const open = [refund(100_000, null, { method: 'card' })]
  assert.equal(orderMoney(card, { ...NOTHING, refunds: open }).leftToPay, 0)
})

test('сколько можно вернуть: по способам, не больше пришедшего', () => {
  const marks = [
    { method: 'kaspi', amount: 20_000 },
    { method: 'kaspi', amount: 100_000 },
    { method: 'bonus', amount: 5_000 },
  ]
  assert.deepEqual(refundable(marks, [{ method: 'kaspi', amount: 30_000 }]), [
    { method: 'kaspi', amount: 90_000 },
    { method: 'bonus', amount: 5_000 },
  ])
  const money = { available: 90_000, received: 95_000 }
  assert.equal(refundError({ amount: 90_000, place: 'leave' }, money), null)
  assert.match(
    refundError({ amount: 90_001, place: 'leave' }, money) ?? '',
    /Больше вернуть нельзя/,
  )
  assert.match(refundError({ amount: 0, place: 'leave' }, money) ?? '', /Впишите сумму/)
  assert.match(refundError({ amount: 10, place: 'kaspi' }, money) ?? '', /что с местом/)
  assert.match(
    refundError({ amount: 90_000, place: 'keep' }, { available: 90_000, received: 90_000 }) ?? '',
    /Вернули все деньги/,
  )
})

const item = (id, extra = {}) => ({
  id,
  path: 'pay',
  launch: 1,
  courseTitle: `Курс ${id}`,
  seats: 1,
  price: 100_000,
  due: 100_000,
  rest: 0,
  bonus: 10_000,
  listeners: [{ id: `l-${id}`, name: `Ученик ${id}` }],
  ...extra,
})
const team = item('a', {
  seats: 3,
  price: 100_001,
  due: 60_000,
  rest: 240_003,
  bonus: 100,
  listeners: [
    { id: '1', name: 'Первый' },
    { id: '2', name: 'Второй' },
  ],
})

test('один из трёх: строка заказа делится, сумма та же, места получают новые номера', () => {
  assert.deepEqual(
    seatList([team]).map((seat) => seat.name),
    ['Первый', 'Второй', 'Место 3, имя не вписано'],
  )
  const result = pickSeats([team, item('b')], ['a:0'], () => 'new')
  assert.ok(result)
  const [rest, part, other] = result.items
  assert.deepEqual(
    [rest?.id, rest?.seats, part?.id, part?.seats, other?.id],
    ['a', 2, 'new', 1, 'b'],
  )
  for (const name of ['due', 'rest', 'bonus'])
    assert.equal((rest?.[name] ?? 0) + (part?.[name] ?? 0), team[name], name)
  assert.deepEqual(part?.listeners, [{ name: 'Первый' }])
  assert.deepEqual(rest?.listeners, [{ id: '2', name: 'Второй' }])
  assert.deepEqual(result.picked, ['new'])
  // Сначала уезжает выбранный, потом его номер занимает следующий.
  assert.deepEqual(result.moves, [
    ['a:0', 'new:0'],
    ['a:1', 'a:0'],
    ['a:2', 'a:1'],
  ])
})

test('выбрали всех — строка целая; чужое или пустое место — отказ', () => {
  const whole = pickSeats([team], ['a:0', 'a:1', 'a:2'], () => 'new')
  assert.deepEqual(whole?.items, [team])
  assert.deepEqual(whole?.picked, ['a'])
  assert.equal(
    pickSeats([team], ['a:3'], () => 'new'),
    null,
  )
  assert.equal(
    pickSeats([team], [], () => 'new'),
    null,
  )
  assert.equal(
    pickSeats([{ ...team, refusedAt: '2026-12-28' }], ['a:0'], () => 'new'),
    null,
  )
})

test('отказ от одного курса из двух: ждём остаток только за второй', () => {
  const items = [
    item('a', { due: 20_000, rest: 80_000 }),
    item('b', { due: 20_000, rest: 130_000 }),
  ]
  assert.equal(waivedBy(items, ['a'], 210_000), 80_000)
  assert.equal(waivedBy(items, ['a', 'b'], 210_000), 210_000)
  assert.equal(waivedBy(items, ['a'], 0), 0)
  // Внесли не ровно брони — доля курса в остатке.
  const equal = [item('a'), item('b')]
  assert.equal(waivedBy(equal, ['a'], 50_000), 25_000)
  assert.equal(refusedAll([{ ...item('a'), refusedAt: 'x' }, item('b')]), false)
  assert.equal(refusedAll([{ ...item('a'), refusedAt: 'x' }, item('r', { path: 'reserve' })]), true)
  assert.equal(refusedAll([item('r', { path: 'reserve' })]), false)
})

test('места групп: перевод, отказ и повтор; старая запись «группа — места» не снимает второй раз', () => {
  const items = [item('a'), item('b', { launch: 2 })]
  const none = { free: [], take: [], keep: [] }
  assert.deepEqual(seatPlan(null, items, false), none)
  const taken = [
    { item: 'a', launch: 1, seats: 1 },
    { item: 'b', launch: 2, seats: 1 },
  ]
  assert.deepEqual(seatPlan(null, items, true).take, taken)
  assert.deepEqual(seatPlan(taken, items, true), { ...none, keep: taken })
  // Перевели «a» из группы 1 в группу 3.
  const moved = seatPlan(taken, [item('a', { launch: 3 }), items[1]], true)
  assert.deepEqual(moved.free, [{ launch: 1, seats: 1 }])
  assert.deepEqual(moved.take, [{ item: 'a', launch: 3, seats: 1 }])
  // Отказались от «b».
  const left = seatPlan(taken, [items[0], { ...items[1], refusedAt: 'x' }], true)
  assert.deepEqual(left.free, [{ launch: 2, seats: 1 }])
  assert.deepEqual(left.take, [])
  assert.deepEqual(seatPlan(taken, items, false).free.length, 2)
  // До 28.12.2026: у группы 2 места не вписаны — их и не снимали; теперь тоже не снимаем.
  assert.deepEqual(seatPlan([{ launch: 1, seats: 1 }], items, true), {
    ...none,
    keep: [taken[0], { item: 'b', launch: 2, seats: 0 }],
  })
  assert.deepEqual(seatPlan([], items, true).take, [])
})

test('бонусы: за возвращённое не положены, потраченные возвращаются', () => {
  const base = {
    payment: 'kaspi',
    company: false,
    total: 200_000,
    bonus: 20_000,
    paidByBonus: 0,
    items: [item('a'), item('b')],
  }
  assert.equal(bonusDue(base, ['kaspi'], INSTALLMENT_DEFAULTS).amount, 20_000)
  assert.equal(
    bonusDue({ ...base, givenBack: 50_000 }, ['kaspi'], INSTALLMENT_DEFAULTS).amount,
    15_000,
  )
  const refused = { ...base, items: [item('a'), { ...item('b'), refusedAt: 'x' }] }
  assert.equal(bonusDue(refused, ['kaspi'], INSTALLMENT_DEFAULTS).amount, 10_000)

  const mark = (amount, extra = {}) => ({
    state: 'active',
    what: 'other',
    method: 'bonus',
    amount,
    createdAt: '2026-12-20T10:00:00.000Z',
    ...extra,
  })
  const marks = [
    mark(5000),
    mark(3000, { createdAt: '2026-12-21T10:00:00.000Z' }),
    mark(4000, { what: 'refund', createdAt: '2026-12-28T10:00:00.000Z' }),
    mark(999, { method: 'kaspi' }),
  ]
  assert.deepEqual(spentBonus(marks), [{ amount: 4000, createdAt: '2026-12-20T10:00:00.000Z' }])
  const lot = { amount: 10_000, from: '2026-12-01', until: '2027-12-01' }
  assert.equal(
    bonusAccount([lot], [{ amount: 4000, day: '2026-12-20' }], '2026-12-28').balance,
    6000,
  )
})
