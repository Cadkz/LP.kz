import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  dayPart,
  scheduleFilter,
  scheduleHref,
  scheduleOptions,
} from '../src/domain/scheduleFilter.mjs'

const L = [
  { id: 1, state: 'sale', time: '19:00–21:30', format: 'online' },
  { id: 2, state: 'reserve', time: '09:00–12:00', format: 'online' },
  { id: 3, state: 'reserve', time: '10:00–17:00', format: 'offline' },
  { id: 4, state: 'running', time: '19:00–21:30', format: 'offline' },
  { id: 5, state: 'sale', time: null, format: 'online' },
]
const ids = (list) => list.map((item) => item.id)

test('время дня — по часу начала', () => {
  assert.equal(dayPart('19:00–21:30'), 'evening')
  assert.equal(dayPart('17.00-19.00'), 'evening')
  assert.equal(dayPart('16:00–18:00'), 'day')
  assert.equal(dayPart('9:30–12:30'), 'day')
  assert.equal(dayPart('по согласованию'), null)
  assert.equal(dayPart(null), null)
})

test('отбор по времени и формату', () => {
  assert.deepEqual(ids(scheduleFilter(L, {}).launches), [1, 2, 3, 4, 5])
  assert.deepEqual(ids(scheduleFilter(L, { time: 'day' }).launches), [2, 3])
  assert.deepEqual(ids(scheduleFilter(L, { time: 'day', format: 'offline' }).launches), [3])
})

test('значение без групп или с ошибкой не действует: пустой страницы не бывает', () => {
  const r = scheduleFilter(L, { time: 'evening', format: 'offline' })
  assert.equal(r.time, 'evening')
  assert.equal(r.format, null)
  assert.equal(scheduleFilter(L, { time: 'night', format: ['online'] }).launches.length, 5)
})

test('варианты списков считаются с учётом другого списка, идущие группы — нет', () => {
  assert.deepEqual(scheduleOptions(L, { time: null, format: null }), {
    times: [
      { value: 'evening', count: 1 },
      { value: 'day', count: 2 },
    ],
    formats: [
      { value: 'online', count: 3 },
      { value: 'offline', count: 1 },
    ],
  })
  assert.deepEqual(scheduleOptions(L, { time: 'evening', format: null }).formats, [
    { value: 'online', count: 1 },
  ])
})

test('адрес расписания', () => {
  assert.equal(scheduleHref({}), '/schedule')
  assert.equal(
    scheduleHref({ view: 'calendar', program: 'revit', time: 'day', month: '2027-01' }),
    '/schedule?view=calendar&program=revit&time=day&month=2027-01',
  )
})
