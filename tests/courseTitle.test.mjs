import assert from 'node:assert/strict'
import { test } from 'node:test'
import { plainCourseTitle, shortCourseTitle } from '../src/domain/courseTitle.mjs'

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
  for (const [title, short] of cases) assert.equal(plainCourseTitle(title), short, title)
})

test('названия без приставки не меняются', () => {
  for (const title of [
    'Вводный курс в ТИМСО',
    '«Autodesk Advance Steel». Базовый курс',
    'Autodesk Revit Architecture. Расширенный курс',
    'Курсы для проектировщиков',
  ])
    assert.equal(plainCourseTitle(title), title)
})

test('своё короткое название из админки важнее', () => {
  assert.equal(shortCourseTitle('Онлайн курс «SCAD office»', '  SCAD Office  '), 'SCAD Office')
  assert.equal(shortCourseTitle('Онлайн курс «SCAD office»', '   '), 'SCAD office')
})

test('короткое название одно на весь сайт: без «Autodesk» и «Онлайн»', () => {
  for (const [title, short] of [
    ['Онлайн курс «Autodesk Revit для архитектора»', 'Revit для архитектора'],
    ['Autodesk Revit Structure 2027', 'Revit Structure 2027'],
    [
      'Онлайн курс «Autodesk Civil 3D. Проектирование внешних сетей» (углубленный)',
      'Civil 3D. Проектирование внешних сетей (углубленный)',
    ],
    ['«Autodesk Advance Steel». Базовый курс', 'Advance Steel. Базовый курс'],
    ['Практикум «Autodesk Revit ОВ и ВК»', 'Практикум «Revit ОВ и ВК»'],
    [
      'Онлайн семинар «Dynamo для проектировщиков: автоматизация задач в Autodesk Revit»',
      'Семинар «Dynamo для проектировщиков: автоматизация задач в Revit»',
    ],
    [
      'Проектирование автомобильных дорог в Autodesk Civil 3D',
      'Проектирование автомобильных дорог в Civil 3D',
    ],
    [
      'Сертификация Autodesk Certified Professional (ACP)',
      'Сертификация Autodesk Certified Professional (ACP)',
    ],
    ['Полный онлайн курс «BIM-менеджер»', 'BIM-менеджер'],
  ])
    assert.equal(shortCourseTitle(title), short, title)
})
