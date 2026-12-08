import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scheduleMonths } from '../src/domain/scheduleMonths.mjs'

const L = [
  { start: '2026-12-01T00:00', state: 'running' },
  { start: '2026-12-10T00:00', state: 'sale' },
  { start: '2027-01-12T00:00', state: 'sale' },
  { start: '2027-01-20T00:00', state: 'reserve' },
  { start: '2027-03-02T00:00', state: 'reserve' },
]

test('уже идущие группы не показываются, месяцы со счётчиком', () => {
  const r = scheduleMonths(L, undefined)
  assert.deepEqual(r.months, [
    { key: '2026-12', count: 1 },
    { key: '2027-01', count: 2 },
    { key: '2027-03', count: 1 },
  ])
  assert.equal(r.shown.get('2026-12')?.length, 1)
})

test('без выбора: на телефоне ближайший месяц, остальные — счётчиком', () => {
  const r = scheduleMonths(L, undefined)
  assert.equal(r.phoneFirstOnly, true)
  assert.equal(r.rest, 3)
  assert.equal(r.selected, null)
})

test('все месяцы и выбранный месяц', () => {
  assert.equal(scheduleMonths(L, 'all').phoneFirstOnly, false)
  const r = scheduleMonths(L, '2027-01')
  assert.equal(r.selected, '2027-01')
  assert.deepEqual([...r.shown.keys()], ['2027-01'])
})

test('месяц без групп в адресе — как без выбора', () => {
  const r = scheduleMonths(L, '2027-02')
  assert.equal(r.selected, null)
  assert.equal(r.shown.size, 3)
})

test('один месяц — кнопка не нужна', () => {
  assert.equal(scheduleMonths(L.slice(0, 2), undefined).phoneFirstOnly, false)
})
