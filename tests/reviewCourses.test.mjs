import assert from 'node:assert/strict'
import { test } from 'node:test'
import { reviewCourses } from '../src/domain/reviewCourses.mjs'

test('курсы с отзывами — по числу отзывов, затем по алфавиту (русские названия раньше латиницы); без курса не считаем', () => {
  const autocad = { slug: 'autocad', title: 'AutoCAD' }
  const civil = { slug: 'civil', title: 'Civil 3D' }
  const abc = { slug: 'abc', title: 'АВС' }
  const result = reviewCourses([
    { course: civil },
    { course: autocad },
    { course: null },
    { course: autocad },
    { course: abc },
  ])
  assert.deepEqual(result, [
    { slug: 'autocad', title: 'AutoCAD', count: 2 },
    { slug: 'abc', title: 'АВС', count: 1 },
    { slug: 'civil', title: 'Civil 3D', count: 1 },
  ])
})
