import assert from 'node:assert/strict'
import test from 'node:test'
import { monthGrid, monthTitle, parseMonth, shiftMonth } from '../src/domain/calendar.mjs'

test('сетка месяца с понедельника', () => {
  const weeks = monthGrid('2026-12')
  // 1 декабря 2026 — вторник: одна пустая клетка в начале.
  assert.deepEqual(weeks[0], [
    null,
    '2026-12-01',
    '2026-12-02',
    '2026-12-03',
    '2026-12-04',
    '2026-12-05',
    '2026-12-06',
  ])
  assert.equal(weeks.length, 5)
  assert.equal(weeks.at(-1)?.[3], '2026-12-31')
  assert.equal(weeks.at(-1)?.[4], null)
  assert.equal(monthGrid('2027-02').flat().filter(Boolean).length, 28)
})

test('месяцы: название, сдвиг, разбор адреса', () => {
  assert.equal(monthTitle('2027-01'), 'Январь 2027')
  assert.equal(shiftMonth('2026-12', 1), '2027-01')
  assert.equal(shiftMonth('2027-01', -1), '2026-12')
  assert.equal(parseMonth('2027-03'), '2027-03')
  assert.equal(parseMonth('2027-13'), null)
  assert.equal(parseMonth(['2027-03']), null)
})
