import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickReviews, reviewFilters } from '../src/domain/reviewCourses.mjs'

const review = (program, slug, text = 'Отзыв') => ({
  program,
  course: slug ? { slug, title: `Курс ${slug}` } : null,
  text,
})
const ALL = [
  review('Revit', 'revit-a', 'Коротко'),
  review('AutoCAD', 'cad'),
  review('Revit', 'revit-b', 'Очень подробный отзыв о курсе'),
  review('Revit', 'revit-b'),
  review(null, null),
]

test('программы и курсы — по числу отзывов, отзыв без курса не мешает', () => {
  const filters = reviewFilters(ALL, {})
  assert.deepEqual(
    filters.programs.map((p) => [p.slug, p.count]),
    [
      ['revit', 3],
      ['autocad', 1],
    ],
  )
  assert.deepEqual(
    filters.courses.map((c) => c.slug),
    ['revit-b', 'cad', 'revit-a'],
  )
  assert.equal(pickReviews(ALL, filters, 'new').length, 5)
})

test('программа сужает список курсов, курс сам включает свою программу', () => {
  const program = reviewFilters(ALL, { program: 'revit' })
  assert.deepEqual(
    program.courses.map((c) => c.slug),
    ['revit-b', 'revit-a'],
  )
  assert.equal(pickReviews(ALL, program, 'new').length, 3)
  const course = reviewFilters(ALL, { course: 'revit-b' })
  assert.equal(course.program?.slug, 'revit')
  assert.equal(pickReviews(ALL, course, 'new').length, 2)
})

test('«сначала подробные» и незнакомые значения', () => {
  const filters = reviewFilters(ALL, { program: 'нет', course: 'нет' })
  assert.equal(filters.program, null)
  assert.equal(pickReviews(ALL, filters, 'long')[0]?.text, 'Очень подробный отзыв о курсе')
})
