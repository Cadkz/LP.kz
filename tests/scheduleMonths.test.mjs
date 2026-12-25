import assert from 'node:assert/strict'
import { test } from 'node:test'
import { scheduleMonths, scheduleParts } from '../src/domain/scheduleMonths.mjs'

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
  assert.equal(r.phoneMonth, '2026-12')
  // Резерв не считаем: он свёрнут под своей кнопкой.
  assert.equal(r.rest, 1)
  assert.equal(r.selected, null)
})

test('все месяцы и выбранный месяц', () => {
  assert.equal(scheduleMonths(L, 'all').phoneMonth, null)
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
  assert.equal(scheduleMonths(L.slice(0, 2), undefined).phoneMonth, null)
})

test('две части: запись открыта и резерв, общий месяц — в обеих', () => {
  const parts = scheduleParts(scheduleMonths(L, undefined).shown)
  assert.deepEqual(
    parts.map((part) => [part.key, part.count, part.months.map(([key]) => key)]),
    [
      ['open', 2, ['2026-12', '2027-01']],
      ['reserve', 2, ['2027-01', '2027-03']],
    ],
  )
  assert.equal(scheduleParts(scheduleMonths(L, '2026-12').shown).length, 1)
})
