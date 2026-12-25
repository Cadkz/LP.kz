import assert from 'node:assert/strict'
import { test } from 'node:test'
import { catalogParts } from '../src/domain/catalogParts.mjs'
import { isExam } from '../src/domain/courseKind.mjs'

const course = (id, next, recorded = false) => ({ id, next, recorded })

test('каталог: группы, по заявке, в записи — порядок внутри прежний', () => {
  const parts = catalogParts([
    course(1, {}),
    course(2, null),
    course(3, null, true),
    course(4, {}),
    course(5, null),
  ])
  assert.deepEqual(
    parts.map((part) => [part.key, part.courses.map(({ id }) => id)]),
    [
      ['groups', [1, 4]],
      ['request', [2, 5]],
      ['recorded', [3]],
    ],
  )
})

test('пустых частей нет', () => {
  assert.deepEqual(
    catalogParts([course(1, null)]).map(({ key }) => key),
    ['request'],
  )
  assert.deepEqual(catalogParts([]), [])
})

test('экзамен — не курс', () => {
  assert.equal(isExam('Сертификация Autodesk Certified Professional (ACP)'), true)
  assert.equal(isExam('Онлайн курс «Autodesk Revit для архитектора»'), false)
})
