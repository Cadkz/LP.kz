import assert from 'node:assert/strict'
import test from 'node:test'
import { isAutodeskCourse } from '../src/domain/autodesk.mjs'

test('курсы Autodesk узнаются по названию и программе', () => {
  assert.equal(isAutodeskCourse('AutoCAD. Основы работы'), true)
  assert.equal(isAutodeskCourse('Практикум «Autodesk Revit ОВ и ВК»'), true)
  assert.equal(isAutodeskCourse('Проектирование внешних сетей', ['Civil 3D']), true)
  assert.equal(isAutodeskCourse('Визуализация интерьера', ['3ds Max']), true)
  assert.equal(isAutodeskCourse('Revit2027. Быстрый старт'), true)
})

test('прочие курсы — не Autodesk', () => {
  assert.equal(isAutodeskCourse('nanoCAD. Основы', ['nanoCAD']), false)
  assert.equal(isAutodeskCourse('ЛИРА-САПР. Расчёт конструкций', ['LIRA-FEM']), false)
  assert.equal(isAutodeskCourse('1С: Бухгалтерия 8', ['1С']), false)
  assert.equal(isAutodeskCourse('Сметное дело в АВС-4'), false)
  assert.equal(isAutodeskCourse('SCAD Office', ['SCAD']), false)
})

test('программа не от Autodesk поверх Revit или 3ds Max — сертификат Autodesk не обещаем', () => {
  const revit = ['Revit']
  assert.equal(
    isAutodeskCourse('Онлайн курс «Расчёт вентиляции в MagiCAD для Revit MEP»', revit),
    false,
  )
  assert.equal(isAutodeskCourse('Курс Unreal Engine 5 визуализация интерьера', ['3ds Max']), false)
  assert.equal(
    isAutodeskCourse('Курс «Визуализация в 3ds Max + V-Ray с использованием Unreal Engine 5»'),
    true,
  )
})
