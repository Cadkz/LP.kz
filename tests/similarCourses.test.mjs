import assert from 'node:assert/strict'
import { test } from 'node:test'
import { similarCourses } from '../src/domain/similarCourses.mjs'

const REVIT = 1
const ACAD = 2
const BIM = 10
const C1 = 11
const course = (id, title, software, topics, next = null) => ({ id, title, software, topics, next })

const base = course(1, 'Revit. Базовый', [REVIT], [BIM])
const all = [
  base,
  course(2, 'Revit ОВ и ВК', [REVIT], [BIM]),
  course(3, 'Revit. Продвинутый', [REVIT], [BIM], { start: '2026-12-20', state: 'sale' }),
  course(4, 'Navisworks', [], [BIM], { start: '2026-12-10', state: 'sale' }),
  course(5, '1С: Бухгалтерия', [], [C1], { start: '2026-12-01', state: 'sale' }),
  course(6, 'AutoCAD', [ACAD], [], { start: '2026-12-05', state: 'sale' }),
]

test('сначала та же программа, среди них — с ближайшим стартом, затем та же тема', () => {
  assert.deepEqual(
    similarCourses(base, all).map((c) => c.id),
    [3, 2, 4],
  )
})

test('без общей программы и темы курс не попадает, сам курс — тоже', () => {
  const ids = similarCourses(base, all, 10).map((c) => c.id)
  assert.ok(!ids.includes(1) && !ids.includes(5) && !ids.includes(6))
})

test('резерв после записи, раньше курса без дат', () => {
  const list = [
    base,
    course(7, 'Б', [REVIT], [], null),
    course(8, 'А', [REVIT], [], { start: '2027-06-01', state: 'reserve' }),
    course(9, 'В', [REVIT], [], { start: '2027-01-01', state: 'sale' }),
  ]
  assert.deepEqual(
    similarCourses(base, list).map((c) => c.id),
    [9, 8, 7],
  )
})
