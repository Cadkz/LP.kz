import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shortCourseTitle, titleBesideLabels } from '../src/domain/courseTitle.mjs'

const cases = [
  ['Онлайн курс «AutoCAD. Основы работы»', 'AutoCAD. Основы работы'],
  ['Онлайн курс «SCAD office»', 'SCAD office'],
  ['Онлайн курс «Autodesk Revit – конструктив»', 'Autodesk Revit – конструктив'],
  [
    'Онлайн курс «Autodesk Civil 3D. Проектирование внешних сетей» (углубленный)',
    'Autodesk Civil 3D. Проектирование внешних сетей (углубленный)',
  ],
  [
    'Онлайн курс «MapInfo Professional» (геоинформационная система)',
    'MapInfo Professional (геоинформационная система)',
  ],
  [
    'Онлайн курс «Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN» для продвинутых пользователей',
    'Расчет в ПК LIRA-FEM согласно Евронормам СП РК EN для продвинутых пользователей',
  ],
  [
    'Онлайн экспресс-курс «Разработка проектов организации строительства с применением программного комплекса «АККОРД ПОС»',
    'Разработка проектов организации строительства с применением программного комплекса «АККОРД ПОС»',
  ],
  ['Онлайн курс Autodesk Inventor', 'Autodesk Inventor'],
  ['Онлайн курс Autodesk Revit MEP: ОВ и ВК. 2027', 'Autodesk Revit MEP: ОВ и ВК. 2027'],
  ['Онлайн курс "Основы 3Ds MAX"', 'Основы 3Ds MAX'],
  [
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Базовый курс"',
    'Платформа nanoCAD. Базовый курс',
  ],
  [
    'Онлайн курс от разработчика в записи "Платформа nanoCAD. Модуль "СПДС"',
    'Платформа nanoCAD. Модуль "СПДС"',
  ],
  ['Онлайн курс в записи «Отопление жилых зданий в Revit»', 'Отопление жилых зданий в Revit'],
  ['Онлайн-курс «Civil 3D. Генплан»', 'Civil 3D. Генплан'],
  ['Полный онлайн курс «BIM-менеджер»', 'BIM-менеджер'],
  [
    'Очный курс «Расчет по нормам СП РК EN в ПК LIRA-FEM» продвинутый уровень',
    'Расчет по нормам СП РК EN в ПК LIRA-FEM продвинутый уровень',
  ],
  ['Специальный курс «Revit. Металлические конструкции»', 'Revit. Металлические конструкции'],
  ['Спецкурс Revit проектирование конструкций ЛЭП', 'Revit проектирование конструкций ЛЭП'],
  ['Курс BIM менеджмент. Углубленный курс', 'BIM менеджмент. Углубленный курс'],
]

test('приставка «Онлайн курс» и внешние кавычки убираются', () => {
  for (const [title, short] of cases) assert.equal(shortCourseTitle(title), short, title)
})

test('названия без приставки не меняются', () => {
  for (const title of [
    'Вводный курс в ТИМСО',
    '«Autodesk Advance Steel». Базовый курс',
    'Autodesk Revit Architecture. Расширенный курс',
    'Курсы для проектировщиков',
  ])
    assert.equal(shortCourseTitle(title), title)
})

test('своё короткое название из админки важнее', () => {
  assert.equal(shortCourseTitle('Онлайн курс «SCAD office»', '  SCAD Office  '), 'SCAD Office')
  assert.equal(shortCourseTitle('Онлайн курс «SCAD office»', '   '), 'SCAD office')
})

test('рядом с метками программы и уровня название без их повтора', () => {
  const civil = 'Autodesk Civil 3D. Проектирование внешних сетей (углубленный)'
  assert.equal(
    titleBesideLabels(civil, { level: 'working', program: 'Civil 3D' }),
    'Civil 3D. Проектирование внешних сетей',
  )
  // Уровень другой или не указан, программа не та — не трогаем.
  assert.equal(titleBesideLabels(civil, { level: 'start', program: null }), civil)
  assert.equal(
    titleBesideLabels('LIRA-FEM. Essentials (Для начинающих)', { level: 'start' }),
    'LIRA-FEM. Essentials',
  )
})
