import assert from 'node:assert/strict'
import { test } from 'node:test'
import { popularCourses } from '../src/domain/homeCourses.mjs'

const course = (id, featured = false) => ({ id, featured })

test('популярные не повторяют ближайшие запуски', () => {
  const all = [course(1), course(2, true), course(3), course(4, true), course(5)]
  assert.deepEqual(
    popularCourses(all, [2, 3, null]).map((c) => c.id),
    [4, 1, 5],
  )
})

test('отмеченные первыми, не больше лимита', () => {
  const all = [course(1), course(2), course(3, true)]
  assert.deepEqual(
    popularCourses(all, [], 2).map((c) => c.id),
    [3, 1],
  )
})
