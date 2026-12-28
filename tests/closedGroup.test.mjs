import assert from 'node:assert/strict'
import { test } from 'node:test'
import { closedGroup, closedTitle } from '../src/domain/closedGroup.mjs'

const TODAY = '2026-12-29'
const at = (start, end, more = {}) => ({
  start: `${start}T12:00:00.000Z`,
  end: `${end}T12:00:00.000Z`,
  status: 'open',
  seatsFree: null,
  ...more,
})
const title = (...launches) => {
  const found = closedGroup(launches, TODAY)
  return found && closedTitle(found)
}

test('мест нет или группу отменили — так и говорим', () => {
  assert.equal(
    title(at('2027-03-09', '2027-03-20', { seatsFree: 0 })),
    'Группа 9–20 марта 2027 заполнена',
  )
  assert.equal(
    title(at('2027-03-09', '2027-03-20', { status: 'cancelled' })),
    'Группу 9–20 марта 2027 отменили',
  )
})

test('можно записаться или встать в резерв — причины нет', () => {
  const full = at('2027-02-09', '2027-02-20', { seatsFree: 0 })
  assert.equal(title(full, at('2027-03-01', '2027-03-05', { seatsFree: 3 })), null)
  // Свободные места не вписаны — записаться можно.
  assert.equal(title(full, at('2027-03-01', '2027-03-05')), null)
  assert.equal(title(full, at('2027-09-01', '2027-09-05')), null)
})

test('групп не было, отмена прошла или строка пропала из таблицы — это не отмена', () => {
  assert.equal(title(), null)
  assert.equal(title(at('2026-12-01', '2027-01-20', { status: 'cancelled' })), null)
  assert.equal(title(at('2027-03-09', '2027-03-20', { missing: true })), null)
  assert.equal(title(at('2027-03-09', '2027-03-20', { status: 'cancelled', missing: true })), null)
})

test('несколько групп: заполненные важнее отменённых, даты по порядку', () => {
  const full = (start, end) => at(start, end, { seatsFree: 0 })
  assert.equal(
    title(
      full('2027-03-09', '2027-03-20'),
      at('2027-01-20', '2027-01-25', { status: 'cancelled' }),
      full('2027-02-01', '2027-02-10'),
    ),
    'Группы 1–10 февраля 2027 и 9–20 марта 2027 заполнены',
  )
})
