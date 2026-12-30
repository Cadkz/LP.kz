import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lessonWeekdays } from '../src/domain/lessonDays.mjs'
import { programGroup } from '../src/domain/programGroup.mjs'

const course = (id, title, next = null, more = {}) => ({
  id,
  title,
  level: null,
  software: [3],
  professions: [],
  next,
  ...more,
})
const sale = (start) => ({ start, state: 'sale' })

test('тот же курс новой версии важнее ближайшей даты', () => {
  const base = course(1, 'Autodesk Revit Structure', null, { professions: ['konstruktor'] })
  const all = [
    base,
    course(2, 'Онлайн курс «Autodesk Revit для архитектора»', sale('2027-01-11')),
    course(3, 'Autodesk Revit Structure 2027', sale('2027-02-01'), {
      professions: ['konstruktor'],
    }),
  ]
  assert.equal(programGroup(base, all)?.id, 3)
})

test('семинар не предлагаем вместо курса, пока есть курс', () => {
  const base = course(1, 'Autodesk Revit. Комбинированный курс')
  const all = [
    course(2, 'Онлайн семинар «Dynamo в Revit»', sale('2027-01-05')),
    course(3, 'Практикум Revit', sale('2027-03-01')),
  ]
  assert.equal(programGroup(base, all)?.id, 3)
})

test('другой программы, курса без даты и курса в записи не предлагаем', () => {
  const base = course(1, 'Autodesk Inventor')
  assert.equal(
    programGroup(base, [
      base,
      course(2, 'AutoCAD', sale('2027-01-05'), { software: [4] }),
      course(3, 'Inventor 2'),
      course(4, 'Онлайн курс в записи «Inventor»', sale('2027-01-05')),
    ]),
    null,
  )
})

test('дни недели — только когда точно выходят из таблицы', () => {
  const days = (start, end, count) => lessonWeekdays({ start, end, days: count })
  assert.equal(days('2027-01-11', '2027-01-26', 12), 'по будням')
  assert.equal(days('2027-03-03', '2027-03-04', 2), 'ср, чт')
  assert.equal(days('2027-02-01', '2027-02-12', 6), 'пн, ср, пт')
  assert.equal(days('2027-02-06', '2027-02-14', 4), 'по выходным')
  // Оба понедельника — праздники (15 и 22 марта), остальные будни заняты.
  assert.equal(days('2027-03-09', '2027-03-26', 10), 'по будням')
  // Число занятий не сходится — молчим.
  assert.equal(days('2027-03-09', '2027-03-26', 9), null)
  assert.equal(days('2027-02-01', '2027-02-01', 1), null)
  assert.equal(days('2027-02-01', null, 5), null)
})
