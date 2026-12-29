import assert from 'node:assert/strict'
import { test } from 'node:test'
import { orderInForce, sameCourses } from '../src/domain/sameOrder.mjs'

test('такой же заказ — тот же курс и та же группа (аудит 28.12.2026, № 14)', () => {
  const ordered = [
    { course: 1, launch: 10, title: 'AutoCAD' },
    { course: 2, launch: null, title: 'Civil 3D' },
    { course: 3, launch: 30, title: 'Revit', refusedAt: '2026-12-01' },
    { course: null, launch: null, title: 'Удалённый курс' },
  ]
  assert.deepEqual(sameCourses([{ course: 1, launch: 10 }], ordered), ['AutoCAD'])
  // Другая группа, заявка вместо группы и курс, от которого отказались, — не повтор.
  assert.deepEqual(sameCourses([{ course: 1, launch: 11 }], ordered), [])
  assert.deepEqual(sameCourses([{ course: 1, launch: null }], ordered), [])
  assert.deepEqual(sameCourses([{ course: 3, launch: 30 }], ordered), [])
  assert.deepEqual(sameCourses([{ course: 2, launch: null }], ordered), ['Civil 3D'])
})

test('закрытый заказ и возврат не считаются', () => {
  assert.equal(orderInForce('closed'), false)
  assert.equal(orderInForce('refunded'), false)
  for (const state of ['waiting', 'card', 'partial', 'paid', 'none'])
    assert.equal(orderInForce(state), true)
})
