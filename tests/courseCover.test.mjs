import assert from 'node:assert/strict'
import { test } from 'node:test'
import { COVERS, coverSrc, guessCover, pickCover } from '../src/domain/courseCover.mjs'

test('обложка по названию курса', () => {
  const cases = [
    ['Revit. Архитектура. Базовый курс', 'c1'],
    ['Онлайн курс «Revit ОВ и ВК»', 'c2'],
    ['Revit MEP: отопление и вентиляция', 'c2'],
    ['Проектирование систем пожаротушения', 'c2'],
    ['Revit. ЭОМ', 'c3'],
    ['AutoCAD Электрика', 'c3'],
    ['ЛИРА-САПР: расчёт ЖБ конструкций по Eurocode 2', 'c4'],
    ['SCAD Office', 'c4'],
    ['Tekla Structures. Металлоконструкции', 'c5'],
    ['Autodesk Civil 3D', 'c6'],
    ['Civil 3D. Геодезия', 'c7'],
    ['Работа с GNSS-приёмником', 'c7'],
    ['AutoCAD. Базовый курс', 'c8'],
    ['nanoCAD Платформа', 'c8'],
    ['3ds Max. Визуализация интерьера', 'c9'],
    ['SolidWorks. Базовый', 'c10'],
    ['Autodesk Fusion', 'c10'],
    ['Geomagic Design X: реверс-инжиниринг', 'c11'],
    ['ПТО и ПОС в строительстве', 'c12a'],
    ['Сметное дело в АВС-KZ', 'c12b'],
    ['Dynamo для Revit', 'c13'],
    ['BIM-координация и совместная работа в Revit', 'c14'],
    ['1С: Бухгалтерия 8.3', 'c15'],
    ['1С: Управление торговлей', 'c16'],
  ]
  for (const [title, key] of cases) assert.equal(guessCover(title), key, title)
})

test('короткие слова не ловятся внутри других', () => {
  assert.equal(guessCover('Пособие для начинающих'), null)
  assert.equal(guessCover('Курс для всех'), null)
  assert.equal(guessCover(''), null)
})

test('порядок выбора: своя, название, программа, тема, «1»', () => {
  assert.equal(pickCover({ cover: 'c9', title: 'Revit' }), 'c9')
  assert.equal(pickCover({ cover: null, title: 'Revit ОВ и ВК', software: ['c1'] }), 'c2')
  assert.equal(
    pickCover({ title: 'Курс для начинающих', software: [null, 'c8'], topics: ['c1'] }),
    'c8',
  )
  assert.equal(pickCover({ title: 'Курс для начинающих', topics: ['c15'] }), 'c15')
  assert.equal(pickCover({ title: 'Курс', cover: 'неизвестно' }), 'c1')
})

test('у каждой обложки есть файл', async () => {
  const { existsSync } = await import('node:fs')
  for (const { value } of COVERS) assert.ok(existsSync(`public${coverSrc(value)}`), value)
})
