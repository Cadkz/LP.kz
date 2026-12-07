import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matchesSearch, normalizeSearch, readSearch } from '../src/domain/courseSearch.mjs'

test('нормализация: регистр, ё, знаки', () => {
  assert.equal(normalizeSearch('  Revit — Базовый, ЁЛКА '), 'revit базовый елка')
})

test('пустой запрос подходит всем', () => {
  assert.equal(matchesSearch('', ['AutoCAD']), true)
  assert.equal(readSearch('   '), undefined)
  assert.equal(readSearch(['a']), undefined)
})

test('все слова должны найтись в названии или программе', () => {
  const names = ['Проектирование конструкций', 'Autodesk Revit']
  assert.equal(matchesSearch('revit', names), true)
  assert.equal(matchesSearch('Ревит', names), true)
  assert.equal(matchesSearch('рев', names), true)
  assert.equal(matchesSearch('автокад', names), false)
  assert.equal(matchesSearch('конструк revit', names), true)
  assert.equal(matchesSearch('конструкций civil', names), false)
  assert.equal(matchesSearch('1с', ['1С: Бухгалтерия']), true)
})

test('длинный запрос обрезается', () => {
  assert.equal(readSearch('а'.repeat(200))?.length, 80)
})
