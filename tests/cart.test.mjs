import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BOOKING_DEFAULTS,
  bookingFee,
  bookingRefundable,
  bookingShort,
  bookingTerms,
  cartKey,
  cartPath,
  cartSums,
  coursePrice,
  forBuyer,
  INSTALLMENT_DEFAULTS,
  installmentPlan,
  installmentRule,
  lineBonus,
  linePayment,
  normalizeCart,
  pathNote,
  seatsLimitText,
  waitingKinds,
  waitingText,
} from '../src/domain/cart.mjs'

test('путь курса в корзине', () => {
  assert.equal(cartPath({ state: 'sale', payNow: true }), 'pay')
  assert.equal(cartPath({ state: 'sale', payNow: false }), 'confirm')
  assert.equal(cartPath({ state: 'reserve', payNow: true }), 'reserve')
  assert.equal(cartPath({ state: null, payNow: true }), 'request')
  assert.equal(cartPath({ state: 'running', payNow: false }), 'request')
})

test('рассрочка и наценка — на всех курсах; порог и исключения остались настройкой', () => {
  const s = INSTALLMENT_DEFAULTS
  assert.deepEqual(installmentRule(90_000, ['AutoCAD'], s), { months: 12, markup: 15.5 })
  assert.deepEqual(installmentRule(240_000, ['Autodesk Revit'], s), { months: 12, markup: 15.5 })
  assert.deepEqual(installmentRule(280_000, ['Civil 3D'], s, 6), { months: 6, markup: 15.5 })
  assert.deepEqual(installmentRule(280_000, ['Civil 3D'], s, 1), { months: 12, markup: 15.5 })
  assert.equal(installmentRule(null, ['AutoCAD'], s), null)
  assert.equal(installmentRule(240_000, ['AutoCAD'], s, null, true), null)
  // Если в админке снова поставят порог или исключения — работают.
  const old = { ...s, minPrice: 150_000, noMarkup: ['revit', 'civil 3d'] }
  assert.equal(installmentRule(149_999, ['AutoCAD'], old), null)
  assert.deepEqual(installmentRule(280_000, ['Civil 3D'], old), { months: 12, markup: 0 })
})

test('организация: вместо бонусов скидка — цена без наценки', () => {
  const line = { price: 231_000, bonus: 31_000 }
  assert.deepEqual(forBuyer(line, 'company'), { price: 200_000, bonus: 0, discount: 31_000 })
  assert.deepEqual(forBuyer(line, 'person'), { ...line, discount: 0 })
  assert.deepEqual(forBuyer({ price: null, bonus: 0 }, 'company'), {
    price: null,
    bonus: 0,
    discount: 0,
  })
})

test('цена курса: наценка рассрочки в цене, без рассрочки — бонусы на разницу', () => {
  assert.deepEqual(coursePrice(200_000, { months: 12, markup: 15.5 }), {
    price: 231_000,
    base: 200_000,
    bonus: 31_000,
  })
  assert.deepEqual(coursePrice(150_001, { months: 12, markup: 15.5 }), {
    price: 173_252,
    base: 150_001,
    bonus: 23_251,
  })
  // Наценка 0 или рассрочка выключена у курса — одна цена, бонусов нет.
  assert.deepEqual(coursePrice(229_680, { months: 12, markup: 0 }), {
    price: 229_680,
    base: 229_680,
    bonus: 0,
  })
  assert.deepEqual(coursePrice(90_000, null), { price: 90_000, base: 90_000, bonus: 0 })
})

test('платёж по рассрочке — цена уже с наценкой, вверх до тенге', () => {
  const rule = { months: 12, markup: 15.5 }
  assert.deepEqual(installmentPlan(231_000, 1, rule), {
    months: 12,
    total: 231_000,
    monthly: 19_250,
  })
  assert.equal(installmentPlan(242_550, 2, rule).monthly, 40_425)
  // Остаток после брони 20 000 ₸ за место.
  assert.deepEqual(installmentPlan(240_000, 2, { months: 12, markup: 0 }, 40_000), {
    months: 12,
    total: 440_000,
    monthly: 36_667,
  })
})

test('бонусы: без рассрочки — да, рассрочкой Kaspi — нет, резерв — нет', () => {
  const rule = { months: 12, markup: 15.5 }
  const line = /** @type {const} */ ({ path: 'pay', bonus: 31_000, installment: rule })
  assert.equal(lineBonus(line, 2, 'card'), 62_000)
  assert.equal(lineBonus(line, 1, 'kaspi'), 31_000)
  assert.equal(lineBonus(line, 1, 'invoice'), 31_000)
  assert.equal(lineBonus(line, 1, 'kaspi-credit'), 0)
  assert.equal(lineBonus({ ...line, path: 'reserve' }, 1, 'none'), 0)
  assert.equal(lineBonus({ ...line, bonus: 0 }, 1, 'card'), 0)
})

test('итоги корзины по путям', () => {
  const sums = cartSums([
    { path: 'pay', price: 240_000, seats: 2 },
    { path: 'confirm', price: 120_000, seats: 1 },
    { path: 'reserve', price: 280_000, seats: 1 },
    { path: 'request', price: null, seats: 3 },
  ])
  assert.deepEqual(sums, {
    payNow: 480_000,
    afterConfirm: 120_000,
    rest: 0,
    total: 600_000,
    waiting: 2,
  })
})

test('бронь: 20 000 ₸ за место у всех курсов', () => {
  assert.equal(bookingFee(150_000), 20_000)
  assert.equal(bookingFee(98_600), 20_000)
  assert.equal(bookingFee(20_000), null)
  assert.equal(bookingFee(null), null)
  assert.deepEqual(linePayment(240_000, 2, 'booking'), { due: 40_000, rest: 440_000 })
  assert.deepEqual(linePayment(98_600, 1, 'booking'), { due: 20_000, rest: 78_600 })
  assert.deepEqual(linePayment(98_600, 1, 'full'), { due: 98_600, rest: 0 })
  const sums = cartSums([
    { path: 'pay', price: 240_000, seats: 2, mode: 'booking' },
    { path: 'confirm', price: 98_600, seats: 1, mode: 'full' },
  ])
  assert.deepEqual(sums, {
    payNow: 40_000,
    afterConfirm: 98_600,
    rest: 440_000,
    total: 578_600,
    waiting: 0,
  })
})

test('бронь и рассрочка выключаются в настройках, у курса — «Без рассрочки»', () => {
  const s = INSTALLMENT_DEFAULTS
  assert.equal(installmentRule(240_000, ['Revit'], { ...s, enabled: false }), null)
  assert.equal(installmentRule(240_000, ['Revit'], s, null, true), null)
  assert.deepEqual(installmentRule(240_000, ['Курс'], { ...s, noMarkup: ['  '] }), {
    months: 12,
    markup: 15.5,
  })
  assert.equal(bookingFee(240_000, { ...BOOKING_DEFAULTS, enabled: false }), null)
  assert.equal(bookingFee(240_000, { ...BOOKING_DEFAULTS, high: 0 }), null)
  assert.match(bookingTerms(5), /за 5 дней до старта/)
  assert.match(bookingTerms(1), /за 1 день до старта/)
  assert.match(bookingTerms(3), /за 3 дня до старта/)
  assert.match(bookingTerms(5), /ближайший такой же курс/)
  assert.match(bookingTerms(5), /вернём всё или перенесём/)
})

test('итоги в браузере — по брони за место с сервера, без настроек', () => {
  const sums = cartSums([
    { path: 'pay', price: 240_000, seats: 2, mode: 'booking', fee: 25_000 },
    { path: 'confirm', price: 98_600, seats: 1, mode: 'booking', fee: null },
  ])
  assert.deepEqual(sums, {
    payNow: 50_000,
    afterConfirm: 98_600,
    rest: 430_000,
    total: 578_600,
    waiting: 0,
  })
})

test('корзина из браузера: мусор отбрасывается, повтор — последняя версия, не больше 10 курсов', () => {
  assert.deepEqual(normalizeCart('x'), [])
  const list = normalizeCart([
    { course: 'revit', launch: 5, seats: 2, mode: 'booking' },
    { course: 'REVIT', launch: 5 },
    { course: 'autocad', launch: 0 },
    { course: 'revit', launch: 5, seats: 3 },
    { course: 'lira', launch: -1 },
    { course: 'scad', seats: 51 },
    null,
  ])
  assert.deepEqual(list, [
    { course: 'autocad', launch: null, seats: 1, mode: 'full' },
    { course: 'revit', launch: 5, seats: 3, mode: 'full' },
  ])
  assert.equal(cartKey(list[0]), 'autocad:0')
  const many = Array.from({ length: 12 }, (_, i) => ({ course: `c${i}`, launch: i + 1 }))
  const kept = normalizeCart(many)
  assert.equal(kept.length, 10)
  assert.equal(kept[0]?.course, 'c2', 'остаются последние добавленные')
})

test('бронь: возврат обещаем, только пока до старта хватает дней', () => {
  assert.equal(bookingRefundable('2026-12-20', '2026-12-15', 5), true)
  assert.equal(bookingRefundable('2026-12-19', '2026-12-15', 5), false)
  assert.match(bookingShort(5), /Вернём бронь при отмене за 5 дней/)
  assert.match(bookingShort(5, false), /меньше 5 дней.*перенесём/)
  assert.doesNotMatch(bookingTerms(5, false), /вернём бронь/)
  // Ст. 686 ГК РК: поздно отменивший вправе получить деньги за вычетом расходов (28.12.2026).
  for (const refundable of [true, false])
    assert.match(bookingTerms(5, refundable), /вернём деньги за вычетом наших расходов/)
})

test('курсы без оплаты: у резерва, заявки и записи — свой ответ', () => {
  const kinds = waitingKinds([
    { path: 'pay', recorded: false },
    { path: 'reserve', recorded: false },
    { path: 'request', recorded: true },
    { path: 'request', recorded: true },
  ])
  assert.deepEqual(kinds, ['reserve', 'recorded'])
  assert.match(waitingText(['request']), /подберёт ближайшую группу/)
  assert.doesNotMatch(waitingText(['request', 'recorded']), /резерв|откроется/)
  assert.doesNotMatch(waitingText(['recorded']), /группу/)
  assert.deepEqual(waitingKinds([{ path: 'confirm', recorded: false }]), [])
})

test('предел мест объясняем: свободные места, размер группы, предел заказа', () => {
  assert.equal(
    seatsLimitText({ seatsLeft: 3, seatsMax: 3, launchId: 1 }),
    'Свободных мест в этой группе — 3.',
  )
  assert.equal(
    seatsLimitText({ seatsLeft: null, seatsMax: 12, launchId: 1 }),
    'Мест в этой группе — не больше 12.',
  )
  assert.equal(
    seatsLimitText({ seatsLeft: null, seatsMax: 50, launchId: null }),
    'В одном заказе — не больше 50 мест.',
  )
})

test('«Места есть» — только если число мест вписано (аудит 28.12.2026, № 11)', () => {
  assert.equal(
    pathNote({ path: 'pay', seatsLeft: null }),
    'Место закрепим за вами сразу после оплаты.',
  )
  assert.match(pathNote({ path: 'pay', seatsLeft: 3 }), /^Места есть\. Место закрепим/)
  for (const path of ['confirm', 'reserve', 'request'])
    assert.doesNotMatch(pathNote({ path, seatsLeft: 3 }), /Места есть/)
})
