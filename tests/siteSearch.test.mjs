import assert from 'node:assert/strict'
import test from 'node:test'
import { rankSearch } from '../src/domain/siteSearch.mjs'

const courses = [
  { title: 'Онлайн курс «Autodesk Revit для архитектора»', names: ['Revit'] },
  { title: 'Revit. Проектирование конструкций', names: ['Revit'] },
  { title: 'Autodesk AutoCAD. Базовый курс', names: ['AutoCAD'] },
  { title: 'BIM-менеджмент', names: ['Revit', 'Navisworks'] },
]

test('находит по русскому написанию программы и ставит выше начинающиеся с запроса', () => {
  const found = rankSearch('ревит', courses).map((c) => c.title)
  assert.deepEqual(found, [
    'Revit. Проектирование конструкций',
    'Онлайн курс «Autodesk Revit для архитектора»',
    'BIM-менеджмент',
  ])
})

test('слова запроса в любом порядке, ё = е', () => {
  const found = rankSearch('базовый автокад', courses).map((c) => c.title)
  assert.deepEqual(found, ['Autodesk AutoCAD. Базовый курс'])
  assert.equal(rankSearch('Ёлка', [{ title: 'Елка', names: [] }]).length, 1)
})

test('ничего не подходит — пустой список', () => {
  assert.deepEqual(rankSearch('солидворкс', courses), [])
})
