import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bonusAccount } from '../src/domain/bonusAccount.mjs'
import { INSTALLMENT_DEFAULTS } from '../src/domain/cart.mjs'
import { clientLaunch } from '../src/domain/clientLetter.mjs'
import {
  bonusDue,
  bookingSum,
  cardDue,
  markAmount,
  markBlocked,
  orderMoney,
  placeHeld,
  readReason,
} from '../src/domain/orderMoney.mjs'
import { paidLetter } from '../src/domain/paidLetter.mjs'

const NOTHING = { marked: 0, refunded: false, closed: false }
const kaspi = { total: 231_000, rest: 211_000, payment: 'kaspi', payNow: 20_000 }

test('деньги по заказу: бронь, доплата, возврат, закрытый, без оплаты', () => {
  assert.deepEqual(orderMoney(kaspi, NOTHING), {
    received: 0,
    leftToPay: 231_000,
    moneyState: 'waiting',
  })
  assert.deepEqual(orderMoney(kaspi, { ...NOTHING, marked: 20_000 }), {
    received: 20_000,
    leftToPay: 211_000,
    moneyState: 'partial',
  })
  assert.equal(orderMoney(kaspi, { ...NOTHING, marked: 231_000 }).moneyState, 'paid')
  assert.equal(orderMoney(kaspi, { ...NOTHING, refunded: true }).moneyState, 'refunded')
  assert.equal(orderMoney(kaspi, { ...NOTHING, closed: true }).moneyState, 'closed')
  assert.equal(orderMoney({ total: 0, payment: 'none' }, NOTHING).moneyState, 'none')
})

test('карта: засчитано только подтверждённое банком; остаток — отметкой; двойная оплата — проверить', () => {
  const card = { total: 231_000, payment: 'card', paymentState: 'new', payNow: 20_000 }
  assert.equal(orderMoney(card, NOTHING).moneyState, 'card')
  assert.equal(orderMoney({ ...card, paymentState: undefined }, NOTHING).moneyState, 'waiting')
  const paid = { ...card, paymentState: 'paid', paidAmount: 20_000 }
  assert.equal(orderMoney(paid, NOTHING).moneyState, 'partial')
  assert.equal(orderMoney(paid, { ...NOTHING, marked: 211_000 }).moneyState, 'paid')
  assert.equal(orderMoney(paid, { ...NOTHING, marked: 231_000 }).moneyState, 'check')
  assert.equal(orderMoney({ ...card, paymentState: 'mismatch' }, NOTHING).moneyState, 'check')
})

test('место за клиентом — пока деньги есть и заказ не закрыт', () => {
  assert.equal(placeHeld({ received: 1, moneyState: 'partial' }), true)
  assert.equal(placeHeld({ received: 1, moneyState: 'closed' }), false)
  assert.equal(placeHeld({ received: 0, moneyState: 'waiting' }), false)
})

test('сумма отметки: бронь и всё считает сервер, свою сумму не больше остатка', () => {
  const none = { received: 0, leftToPay: 231_000 }
  assert.equal(bookingSum(kaspi), 20_000)
  assert.equal(bookingSum({ total: 231_000, rest: 0 }), 0)
  // Сумму от браузера для брони и «всё» сервер не слушает.
  assert.deepEqual(markAmount({ what: 'booking', amount: 1 }, kaspi, none), {
    ok: true,
    what: 'booking',
    amount: 20_000,
  })
  const after = { received: 20_000, leftToPay: 211_000 }
  assert.equal(markAmount({ what: 'booking' }, kaspi, after).ok, false)
  assert.deepEqual(markAmount({ what: 'full' }, kaspi, after), {
    ok: true,
    what: 'full',
    amount: 211_000,
  })
  for (const amount of [0, -5, 1.5, 'много', null, 211_001])
    assert.equal(markAmount({ what: 'other', amount }, kaspi, after).ok, false, String(amount))
  assert.equal(markAmount({ what: 'other', amount: 5000 }, kaspi, after).ok, true)
  assert.equal(markAmount({ what: 'all' }, kaspi, after).ok, false)
  assert.equal(markAmount({ what: 'full' }, kaspi, { received: 231_000, leftToPay: 0 }).ok, false)
})

test('когда отметить нельзя; причина отмены обязательна', () => {
  assert.equal(markBlocked('waiting'), null)
  assert.equal(markBlocked('partial'), null)
  assert.equal(markBlocked('card'), null)
  for (const state of ['none', 'paid', 'closed', 'check']) assert.ok(markBlocked(state), state)
  assert.equal(readReason('  '), null)
  assert.equal(readReason('  не тот   заказ '), 'не тот заказ')
})

test('бонусы: без рассрочки — да, рассрочка и организация — нет, рассрочку передумали — по наценке', () => {
  const item = {
    price: 231_000,
    seats: 2,
    path: 'pay',
    bonus: 62_000,
    installmentMonths: null,
    courseTitle: 'Revit',
  }
  const order = {
    bonus: 62_000,
    payment: 'kaspi',
    company: false,
    total: 462_000,
    paidByBonus: 0,
    items: [item],
  }
  const settings = INSTALLMENT_DEFAULTS
  assert.deepEqual(bonusDue(order, ['kaspi'], settings), { amount: 62_000, reason: 'ok' })
  assert.equal(bonusDue(order, ['kaspi', 'kaspi-credit'], settings).reason, 'credit')
  assert.equal(bonusDue({ ...order, company: true }, ['invoice'], settings).reason, 'company')
  const credit = {
    ...order,
    bonus: null,
    payment: 'kaspi-credit',
    items: [{ ...item, bonus: null, installmentMonths: 12 }],
  }
  assert.deepEqual(bonusDue(credit, ['kaspi'], settings), { amount: 62_000, reason: 'ok' })
  assert.equal(bonusDue(credit, ['kaspi-credit'], settings).amount, 0)
  // Половину заказа оплатили бонусами — новых бонусов вдвое меньше.
  const half = { ...order, total: 200_000, paidByBonus: 100_000 }
  assert.equal(bonusDue(half, ['kaspi', 'bonus'], settings).amount, 31_000)
})

test('письмо об оплате: курс, даты и что дальше; номер заказа — в конце', () => {
  const course = {
    title: 'AutoCAD. Основы',
    startText: '12 января 2027',
    online: true,
    rows: [['Время', '19:00–20:30']],
  }
  const base = {
    number: 'LP-1',
    amount: 20_000,
    left: 211_000,
    method: 'card',
    cardMask: '440563...5096',
    company: false,
    test: true,
    courses: [course],
    cabinetUrl: 'https://x/cabinet',
    payUrl: 'https://x/pay?a=1&b=2',
    calendar: [{ label: 'Google Календарь', url: 'https://g' }],
  }
  const booking = paidLetter(base)
  assert.equal(booking.subject, 'Место забронировано: AutoCAD. Основы, старт 12 января 2027')
  assert.match(
    booking.text,
    /19:00–20:30[\s\S]*Осталось оплатить 211\s000 ₸[\s\S]*Номер заказа: LP-1/,
  )
  assert.match(booking.text, /деньги не списывались/)
  assert.match(booking.html, /href="https:\/\/x\/pay\?a=1&amp;b=2"/)
  const full = paidLetter({ ...base, left: 0, payUrl: null, test: false })
  assert.equal(full.subject, 'Вы записаны: AutoCAD. Основы, старт 12 января 2027')
  assert.match(full.text, /Открыть личный кабинет: https:\/\/x\/cabinet/)
  assert.doesNotMatch(full.text, /Осталось|не списывались/)
  const team = paidLetter({
    ...base,
    left: 0,
    company: true,
    cabinetUrl: null,
    courses: [course, { ...course, title: 'Revit <2027>' }],
  })
  assert.equal(team.subject, 'Сотрудники записаны: AutoCAD. Основы и ещё 1')
  assert.match(team.html, /Revit &lt;2027&gt;/)
  assert.equal(clientLaunch('2701-ACAD, 12–25 января 2027'), '12–25 января 2027')
  assert.equal(clientLaunch('12–25 января'), '12–25 января')
})

test('картой сейчас: первый платёж, остаток после брони, кому нельзя', () => {
  const base = { payment: 'card', payNow: 20_000, leftToPay: 231_000, company: false }
  assert.equal(cardDue({ ...base, moneyState: 'card' }), 20_000)
  assert.equal(cardDue({ ...base, payment: 'kaspi', moneyState: 'waiting' }), 0)
  const part = { ...base, payment: 'kaspi', leftToPay: 211_000, moneyState: 'partial' }
  assert.equal(cardDue(part), 211_000)
  assert.equal(cardDue({ ...part, company: true }), 0)
  assert.equal(cardDue({ ...part, afterConfirm: 100_000 }), 0)
  for (const moneyState of ['paid', 'closed', 'check', 'refunded', 'none'])
    assert.equal(cardDue({ ...base, moneyState }), 0)
})

test('бонусы: тратим те, что сгорят раньше; возврат, срок, недостача', () => {
  const lots = [
    { amount: 30_000, from: '2027-03-01', until: '2028-03-01' },
    { amount: 10_000, from: '2027-01-10', until: '2028-01-10' },
  ]
  assert.deepEqual(bonusAccount(lots, [], '2027-04-01'), { balance: 40_000, until: '2028-01-10' })
  const spent = [{ amount: 15_000, day: '2027-04-01' }]
  assert.deepEqual(bonusAccount(lots, spent, '2027-04-02'), {
    balance: 25_000,
    until: '2028-03-01',
  })
  assert.equal(bonusAccount(lots, [], '2028-02-01').balance, 30_000)
  // Потратили вовремя, срок остальных вышел потом — трата не съедает чужую часть.
  const early = [{ amount: 10_000, day: '2027-02-01' }]
  assert.equal(bonusAccount(lots, early, '2028-02-01').balance, 30_000)
  // За первый заказ вернули деньги, а его бонусы уже потрачены.
  assert.equal(bonusAccount(lots.slice(0, 1), early, '2027-04-01').balance, 20_000)
  assert.deepEqual(bonusAccount([], early, '2027-04-01'), { balance: 0, until: null })
})

test('письмо о брони: остаток с датой, а когда даты у курсов разные — «до старта»', () => {
  const base = {
    number: 'LP-1',
    amount: 20_000,
    left: 100_000,
    cardMask: null,
    method: 'card',
    company: false,
    test: false,
    courses: [],
    cabinetUrl: null,
    payUrl: null,
    calendar: [],
  }
  assert.match(
    paidLetter({ ...base, until: '10 января 2027' }).text,
    /Осталось оплатить 100.000 ₸ не позже 10 января 2027\./,
  )
  assert.match(paidLetter(base).text, /Осталось оплатить 100.000 ₸ до старта\./)
})
