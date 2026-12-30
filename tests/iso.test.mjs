import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isoBox, isoPath, project } from '../src/domain/iso.mjs'

test('изометрия: x — вправо вниз, y — влево вниз, z — вверх', () => {
  assert.deepEqual(project([0, 0, 0]), [0, 0])
  assert.deepEqual(project([10, 0, 0]), [8.7, 5])
  assert.deepEqual(project([0, 10, 0]), [-8.7, 5])
  assert.deepEqual(project([0, 0, 10]), [0, -10])
})

test('ломаная и три грани бруса', () => {
  assert.equal(
    isoPath([
      [0, 0, 0],
      [0, 0, 10],
    ]),
    'M0 0L0 -10',
  )
  const box = isoBox([0, 0, 0], [10, 10, 10])
  assert.equal(box.top, 'M0 -10L8.7 -5L0 0L-8.7 -5Z')
  // Ближнее ребро общее у левой и правой граней.
  assert.ok(box.left.includes('L0 10L0 0') && box.right.includes('L0 10L0 0'))
})
