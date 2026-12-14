import assert from 'node:assert/strict'
import test from 'node:test'
import { mentionedCourses } from '../src/domain/newsCourses.mjs'

const courses = [
  {
    title: 'Онлайн курс «Эффективное 3D-проектирование в SolidWorks: от эскиза до сборки»',
    shortTitle: 'Эффективное 3D-проектирование в SolidWorks: от эскиза до сборки',
  },
  { title: 'Онлайн курс «AutoCAD. Основы работы»', shortTitle: 'AutoCAD. Основы работы' },
  { title: 'Revit', shortTitle: 'Revit' },
]

test('курс из текста новости находится по названию, порядок — по первому упоминанию', () => {
  const found = mentionedCourses(
    [
      'Новый курс',
      '<p>Сначала «AutoCAD. Основы работы», затем курс «Эффективное 3D-проектирование в SolidWorks: от эскиза до сборки».</p>',
    ],
    courses,
  )
  assert.deepEqual(
    found.map((c) => c.shortTitle),
    ['AutoCAD. Основы работы', 'Эффективное 3D-проектирование в SolidWorks: от эскиза до сборки'],
  )
})

test('короткие названия и части слов не считаются', () => {
  assert.equal(mentionedCourses(['Курсы Revit и AutoCAD'], courses).length, 0)
  assert.equal(mentionedCourses(['AutoCAD. Основы работыXYZ'], courses).length, 0)
})
