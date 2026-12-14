import assert from 'node:assert/strict'
import test from 'node:test'
import { schedulePrograms } from '../src/domain/schedulePrograms.mjs'

const software = [
  { id: 1, slug: 'revit', title: 'Revit' },
  { id: 2, slug: 'autocad', title: 'AutoCAD' },
  { id: 3, slug: 'scad', title: 'SCAD' },
]
const courseSoftware = new Map([
  [10, [1]],
  [11, [2]],
  [12, [1, 2]],
  [13, [3]],
])
const launches = [
  { id: 1, courseId: 10, state: 'sale' },
  { id: 2, courseId: 11, state: 'reserve' },
  { id: 3, courseId: 12, state: 'sale' },
  { id: 4, courseId: 13, state: 'running' },
  { id: 5, courseId: null, state: 'sale' },
]

test('программы — только с группами, куда можно записаться, в порядке админки', () => {
  const result = schedulePrograms(launches, courseSoftware, software, undefined)
  assert.deepEqual(result.programs, [
    { slug: 'revit', title: 'Revit', count: 2 },
    { slug: 'autocad', title: 'AutoCAD', count: 2 },
  ])
  assert.equal(result.selected, null)
  assert.equal(result.launches.length, 5)
})

test('выбранная программа оставляет только свои группы', () => {
  const result = schedulePrograms(launches, courseSoftware, software, 'revit')
  assert.equal(result.selected, 'revit')
  assert.deepEqual(
    result.launches.map((l) => l.id),
    [1, 3],
  )
})

test('неизвестная программа или без групп — всё расписание', () => {
  assert.equal(schedulePrograms(launches, courseSoftware, software, 'scad').selected, null)
  assert.equal(schedulePrograms(launches, courseSoftware, software, ['revit']).selected, null)
})
