import assert from 'node:assert/strict'
import test from 'node:test'
import {
  accessLastDay,
  bestAccess,
  groupPhase,
  isEmail,
  lessonSlot,
  memberAccess,
  normalizeEmail,
  safeLink,
  yearLater,
} from '../src/domain/cabinet.mjs'
import { codeLetter, readCode } from '../src/domain/cabinetCode.mjs'
import { bonusLastDay, fullPaidAt } from '../src/domain/cabinetOrders.mjs'
import { lessonDays, refreshLessons } from '../src/domain/lessonDays.mjs'

test('дни занятий: будни, праздники и переносы — как в настоящем расписании', () => {
  const cases = [
    ['2027-01-11', '2027-01-26', 12],
    ['2027-01-18', '2027-01-22', 5],
    ['2027-03-03', '2027-03-04', 2],
    ['2027-05-04', '2027-05-21', 12], // 7 мая и перенос 9 мая на понедельник
    ['2027-06-22', '2027-07-08', 12], // 6 июля
    ['2027-10-04', '2027-10-28', 18], // 25 октября
    ['2027-10-18', '2027-10-29', 9],
    ['2027-03-31', '2027-04-23', 18],
  ]
  for (const [start, end, days] of cases) {
    const result = lessonDays({ start, end, days })
    assert.equal(result.sure, true, start)
    assert.equal(result.days.length, days, start)
    assert.equal(result.days[0], start)
    assert.equal(result.days.at(-1), end)
  }
  assert.ok(
    !lessonDays({ start: '2027-05-04', end: '2027-05-21', days: 12 }).days.includes('2027-05-10'),
  )
})

test('дни занятий: через день, по выходным, и когда число не сошлось', () => {
  const odd = lessonDays({ start: '2027-02-01', end: '2027-02-12', days: 6 })
  assert.deepEqual(odd, {
    days: ['2027-02-01', '2027-02-03', '2027-02-05', '2027-02-08', '2027-02-10', '2027-02-12'],
    sure: true,
  })
  const weekend = lessonDays({ start: '2027-02-06', end: '2027-02-14', days: 4 })
  assert.deepEqual(weekend.days, ['2027-02-06', '2027-02-07', '2027-02-13', '2027-02-14'])
  // 15 марта — День Конституции (с 2027 года), Наурыз с переносом — 22–24 марта.
  const march = lessonDays({ start: '2027-03-09', end: '2027-03-26', days: 10 })
  assert.equal(march.sure, true)
  assert.ok(!march.days.includes('2027-03-15'))
  // Число не сошлось: дни приблизительные.
  const unsure = lessonDays({ start: '2027-03-09', end: '2027-03-26', days: 9 })
  assert.equal(unsure.sure, false)
  assert.equal(unsure.days.length, 9)
  assert.equal(unsure.days.at(-1), '2027-03-26')
  assert.equal(lessonDays({ start: '2027-02-01', end: null, days: 5 }).days.length, 5)
  assert.deepEqual(lessonDays({ start: '2027-02-01', end: '2027-02-01', days: 1 }), {
    days: ['2027-02-01'],
    sure: true,
  })
})

test('перенос дат: ссылки и записи остаются у урока с тем же номером', () => {
  const rows = [
    { id: 'a', date: '2027-01-11', zoom: 'https://zoom.us/1' },
    { id: 'b', date: '2027-01-12', recording: 'https://youtu.be/x' },
    { id: 'c', date: '2027-01-13' },
  ]
  assert.deepEqual(refreshLessons(rows, ['2027-02-01']), [
    { id: 'a', date: '2027-02-01', zoom: 'https://zoom.us/1' },
    rows[1],
  ])
})

const paid = { received: 100, leftToPay: 0, moneyState: 'paid' }
const member = (extra = {}) => ({
  source: /** @type {const} */ ('order'),
  blocked: false,
  until: '2028-01-26',
  order: paid,
  ...extra,
})

test('доступ: бронь, полная оплата, отмена, возврат, закрытие заказа', () => {
  const today = '2027-01-20'
  assert.equal(memberAccess(member(), today), 'ok')
  const booked = { received: 20, leftToPay: 80, moneyState: 'partial' }
  assert.equal(memberAccess(member({ order: booked }), today), 'booked')
  const none = { received: 0, leftToPay: 100 }
  for (const moneyState of ['waiting', 'card', 'refunded', 'check'])
    assert.equal(memberAccess(member({ order: { ...none, moneyState } }), today), 'unpaid')
  // Закрытый заказ с деньгами (возврат ещё не отмечен) доступа тоже не даёт.
  assert.equal(memberAccess(member({ order: { ...paid, moneyState: 'closed' } }), today), 'unpaid')
  assert.equal(memberAccess(member({ order: null }), today), 'unpaid')
})

test('доступ: добавленный вручную не зависит от заказов, срок и закрытие действуют', () => {
  const manual = member({ source: 'manual', order: null })
  assert.equal(memberAccess(manual, '2028-01-26'), 'ok')
  assert.equal(memberAccess(manual, '2028-01-27'), 'expired')
  assert.equal(memberAccess({ ...manual, blocked: true }, '2027-01-01'), 'blocked')
  const refunded = member({ order: { received: 0, moneyState: 'refunded' } })
  assert.equal(memberAccess(refunded, '2029-01-01'), 'unpaid')
  // Деньги вернули после конца курса — остаётся выданный сертификат; до конца — ничего.
  assert.equal(memberAccess({ ...refunded, end: '2027-01-26' }, '2027-02-01'), 'refunded')
  assert.equal(memberAccess({ ...refunded, end: '2027-01-26' }, '2027-01-20'), 'unpaid')
  assert.equal(
    bestAccess([{ access: 'unpaid' }, { access: 'ok' }, { access: 'booked' }])?.access,
    'ok',
  )
  assert.equal(yearLater('2028-02-29'), '2029-02-28')
  assert.equal(accessLastDay(null, '2027-01-26'), '2028-01-26')
  assert.equal(accessLastDay('2027-03-01', '2027-01-26'), '2027-03-01')
})

test('урок: до занятия Zoom, после — запись на том же месте', () => {
  const lesson = {
    date: '2027-01-11',
    time: '19:00–21:30',
    zoom: true,
    recording: false,
    offline: false,
  }
  const at = (/** @type {string} */ time) => Date.parse(`2027-01-11T${time}:00+05:00`)
  assert.equal(lessonSlot(lesson, 'ok', at('10:00')), 'zoom')
  assert.equal(lessonSlot(lesson, 'ok', at('21:45')), 'zoom')
  assert.equal(lessonSlot(lesson, 'ok', at('22:01')), 'recording-wait')
  assert.equal(lessonSlot({ ...lesson, zoom: false }, 'ok', at('10:00')), 'zoom-wait')
  const recorded = { ...lesson, recording: true }
  assert.equal(lessonSlot(recorded, 'ok', at('10:00')), 'zoom')
  assert.equal(lessonSlot(recorded, 'ok', at('21:31')), 'recording')
  assert.equal(lessonSlot(recorded, 'booked', at('21:31')), 'recording-locked')
  // Бронь: ссылку на занятие не показываем, адрес центра — да.
  assert.equal(lessonSlot(lesson, 'booked', at('10:00')), 'zoom-locked')
  assert.equal(lessonSlot({ ...lesson, zoom: false }, 'booked', at('10:00')), 'zoom-locked')
  assert.equal(
    lessonSlot({ ...lesson, zoom: false, offline: true }, 'booked', at('10:00')),
    'place',
  )
  assert.equal(lessonSlot({ ...lesson, zoom: false, offline: true }, 'ok', at('10:00')), 'place')
  assert.equal(lessonSlot({ ...lesson, zoom: false, offline: true }, 'ok', at('23:00')), 'done')
})

test('идут, скоро, прошли', () => {
  const group = { start: '2027-01-11', end: '2027-01-26', cancelled: false }
  assert.equal(groupPhase(group, '2027-01-10'), 'soon')
  assert.equal(groupPhase(group, '2027-01-11'), 'running')
  assert.equal(groupPhase(group, '2027-01-26'), 'running')
  assert.equal(groupPhase(group, '2027-01-27'), 'past')
  assert.equal(groupPhase({ ...group, cancelled: true }, '2027-01-10'), 'cancelled')
})

test('почта, код и ссылки', () => {
  assert.equal(normalizeEmail('  Ivan@Mail.RU '), 'ivan@mail.ru')
  assert.ok(isEmail('ivan@mail.ru'))
  assert.ok(!isEmail('ivan@mail') && !isEmail('a b@mail.ru') && !isEmail('a@b.ru,c@d.ru'))
  assert.equal(readCode(' 123 456 '), '123456')
  assert.equal(readCode('12345'), null)
  assert.equal(readCode(123456), null)
  assert.ok(codeLetter('123456').subject.startsWith('123456'))
  assert.equal(safeLink('javascript:alert(1)'), null)
  assert.equal(safeLink('https://zoom.us/j/1'), 'https://zoom.us/j/1')
})

test('заказы: день полной оплаты и срок бонусов', () => {
  const marks = [
    { state: 'active', createdAt: '2027-01-10T05:00:00.000Z' },
    { state: 'cancelled', createdAt: '2027-03-10T05:00:00.000Z' },
  ]
  assert.equal(fullPaidAt('2027-01-05T05:00:00.000Z', marks), '2027-01-10T05:00:00.000Z')
  assert.equal(fullPaidAt(null, []), null)
  assert.equal(bonusLastDay('2027-01-10'), '2028-01-10')
  assert.equal(bonusLastDay('2028-02-29'), '2029-02-28')
})
