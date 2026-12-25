import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { splitProgram, topicsLabel } from '../src/domain/courseProgram.mjs'
import { parseCoursePage } from '../src/domain/lpCoursePage.mjs'

test('программа курса старого сайта: вступление и модули «### 1. …»', () => {
  const html = readFileSync(new URL('./fixtures/lp-course-revit.html', import.meta.url), 'utf8')
  const program = splitProgram(parseCoursePage(html).description)
  assert.ok(program)
  assert.match(program.intro, /^Для кого курс/)
  assert.equal(program.title, 'Программа курса')
  assert.equal(program.modules[0]?.number, 1)
  assert.equal(program.modules[0]?.title, 'Введение')
  assert.equal(program.modules[0]?.topics, 5)
  assert.match(program.modules[0]?.body ?? '', /^- Общие сведения о BIM/)
})

test('«День 1»: подзаголовок — первый абзац модуля', () => {
  const markup = [
    'Описание курса.',
    '',
    '## Программа курса',
    '',
    '### День 1',
    '',
    'Введение. Основные понятия Autodesk Revit:',
    '',
    '- Концепция BIM',
    '- Интерфейс',
    '',
    'Создание проекта:',
    '',
    '- Связь с архитектурой',
    '',
    '### День 2',
    '',
    '- Вентиляция',
    '',
    '## Документ',
    '',
    'Сертификат.',
  ].join('\n')
  const program = splitProgram(markup)
  assert.ok(program)
  assert.equal(program.intro, 'Описание курса.')
  assert.deepEqual(
    program.modules.map((m) => [m.number, m.title, m.subtitle, m.topics]),
    [
      [1, 'День 1', 'Введение. Основные понятия Autodesk Revit', 3],
      [2, 'День 2', null, 1],
    ],
  )
  assert.match(
    program.modules[0]?.body ?? '',
    /^- Концепция BIM\n- Интерфейс\n\nСоздание проекта:\n\n- Связь/,
  )
  assert.equal(program.outro, '## Документ\n\nСертификат.')
})

test('без модулей — null (текст целиком, как раньше)', () => {
  assert.equal(splitProgram('Просто описание.\n\n- пункт'), null)
  assert.equal(splitProgram('## Программа курса\n\n### Один модуль\n\n- тема'), null)
  assert.equal(splitProgram(''), null)
})

test('модули без «## Программа»', () => {
  const program = splitProgram('Вступление.\n\n### 1. Первый\n\n- а\n\n### 2. Второй\n\n- б')
  assert.equal(program?.intro, 'Вступление.')
  assert.equal(program?.modules.length, 2)
})

test('склонение «тем»', () => {
  assert.deepEqual([1, 2, 5, 11, 12, 21, 24, 0].map(topicsLabel), [
    '1 тема',
    '2 темы',
    '5 тем',
    '11 тем',
    '12 тем',
    '21 тема',
    '24 темы',
    '0 тем',
  ])
})

test('смешанная разметка старого сайта: дни заголовком и строкой, подтемы, лишние заголовки', () => {
  const markup = [
    '## Программа курса:',
    '### Программа курса',
    '### День 1',
    'Введение. Основные понятия Autodesk Revit:',
    '- Концепция BIM',
    '### Создание проекта:',
    '- Связь с архитектурой',
    'День 2',
    '- Отопление',
    '### 3. Вентиляция',
    '### 3. 1 Воздуховоды',
    '### 3. 2 Решётки',
    'Тема 4. Документация',
    'Занятие 4.1',
    '- Листы',
    '### Модуль 5. Семейства',
    '- Параметры',
    '### 1-й день. Расчёт',
    '- Схема',
  ].join('\n')
  const program = splitProgram(markup)
  assert.ok(program)
  assert.equal(program.title, 'Программа курса')
  assert.deepEqual(
    program.modules.map((m) => [m.number, m.title, m.subtitle, m.topics]),
    [
      [1, 'День 1', 'Введение. Основные понятия Autodesk Revit', 2],
      [2, 'День 2', null, 1],
      [3, 'Вентиляция', null, 2],
      [4, 'Документация', null, 2],
      [5, 'Семейства', null, 1],
      [1, 'Расчёт', null, 1],
    ],
  )
  assert.match(program.modules[0]?.body ?? '', /- Концепция BIM\n\nСоздание проекта:\n\n- Связь/)
  assert.equal(program.modules[2]?.body, '- Воздуховоды\n- Решётки')
})

test('«## Программа курса» дважды: берётся последний, первый — во вступление без заголовка', () => {
  const markup =
    '## Программа курса\n### Цель курса:\nНаучиться.\n## Программа курса\n### ДЕНЬ 1.\n- а\n### ДЕНЬ 2.\n- б'
  const program = splitProgram(markup)
  assert.equal(program?.intro, 'Цель курса:\nНаучиться.'.replace('Цель', '### Цель'))
  assert.deepEqual(
    program?.modules.map((m) => m.title),
    ['День 1', 'День 2'],
  )
})

test('группа без номера с пустыми «### 1. …» — одна карточка с пунктами; все пустые — flat', () => {
  const grouped = splitProgram(
    '## Программа курса\n### Точки\n### 1. Создание точек\n### 2. Стили точек\n### Поверхности\n### 1. По точкам\n### 2. По горизонталям',
  )
  assert.deepEqual(
    grouped?.modules.map((m) => [m.number, m.title, m.topics, m.body]),
    [
      [1, 'Точки', 2, '- Создание точек\n- Стили точек'],
      [2, 'Поверхности', 2, '- По точкам\n- По горизонталям'],
    ],
  )
  assert.equal(grouped?.flat, false)
  const flat = splitProgram('## Программа курса\n### 1. Введение\n### 2. Лента\n### 3. Слои')
  assert.equal(flat?.flat, true)
  assert.equal(flat?.modules.length, 3)
})

test('«### ПРОГРАММА КУРСА» в середине: до него — текст перед модулями', () => {
  const program = splitProgram(
    '## Программа курса\n### Требования к слушателям\nЗнать AutoCAD.\n### ПРОГРАММА КУРСА\n### 1. Начало\n- а\n### 2. Трассы\n- б',
  )
  assert.equal(program?.lead, '### Требования к слушателям\nЗнать AutoCAD.')
  assert.deepEqual(
    program?.modules.map((m) => m.title),
    ['Начало', 'Трассы'],
  )
})

test('длинное название дня — всё равно модуль', () => {
  const long = `1-й день. ${'Выполнение расчёта пространственной рамы с учётом '.repeat(3)}`
  const program = splitProgram(`## Программа курса\n### ${long}\n- а\n### 2-й день. Плиты\n- б`)
  assert.equal(program?.modules.length, 2)
  assert.equal(program?.modules[0]?.number, 1)
})

test('flat: пустых модулей не меньше 60 %', () => {
  const mostlyEmpty = splitProgram('### 1. А\n### 2. Б\n### 3. В\n- г\n### 4. Д\n### 5. Е')
  assert.equal(mostlyEmpty?.flat, true)
  const mostlyFull = splitProgram('### 1. А\n- а\n### 2. Б\n- б\n### 3. В')
  assert.equal(mostlyFull?.flat, false)
})

test('темы внутри дня: название пустого дня, заголовки без номера и нумерованные темы', () => {
  const program = splitProgram(
    [
      '## Программа курса',
      '### День 1',
      '- а',
      '### Кабельные сети',
      '1. Розетки',
      '2. Маркировка',
      '### День 2',
      '### 2. Наружное освещение',
      '### 2. 1.',
      '- Список элементов',
      '### День 3',
      '### 1. Интерфейс.',
      '### 2. Структура данных.',
      '### День 4',
      '### Особые возможности',
      '### 1. Объёмный узел',
      'Пример узла.',
      '### 2. Тестирование',
    ].join('\n'),
  )
  assert.deepEqual(
    program?.modules.map((m) => [m.number, m.title, m.subtitle, m.topics, m.body]),
    [
      [1, 'День 1', null, 3, '- а\n\nКабельные сети:\n\n1. Розетки\n2. Маркировка'],
      [2, 'День 2', 'Наружное освещение', 1, '- Список элементов'],
      [3, 'День 3', null, 2, '- Интерфейс.\n- Структура данных.'],
      [4, 'День 4', 'Особые возможности', 1, 'Объёмный узел:\n\nПример узла.\n\n- Тестирование'],
    ],
  )
  assert.equal(program?.flat, false)
})

test('«Раздел 2 и 3» — номер, а не название; повторы номеров — нумерация подряд', () => {
  const ranges = splitProgram(
    '## Программа курса\n### Раздел 1\n- а\n### Раздел 2 и 3\n### Трассировка\n- б\n### Раздел 4\n- в',
  )
  assert.deepEqual(
    ranges?.modules.map((m) => [m.number, m.title, m.subtitle]),
    [
      [1, 'Раздел 1', null],
      [2, 'Раздел 2 и 3', 'Трассировка'],
      [4, 'Раздел 4', null],
    ],
  )
  const mixed = splitProgram(
    '## Программа курса\n### ОСНОВЫ\n### 1. Нагрузки\n- а\n### 2. Ветер\n- б\n### РАСЧЁТ\n### 3. Рамы\n- в',
  )
  assert.deepEqual(
    mixed?.modules.map((m) => m.number),
    [1, 2, 3, 4, 5],
  )
})
