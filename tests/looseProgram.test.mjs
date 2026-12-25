import assert from 'node:assert/strict'
import { test } from 'node:test'
import { splitProgram } from '../src/domain/courseProgram.mjs'
import {
  calmCase,
  programSize,
  splitTopic,
  topicGroups,
  topicsPreview,
} from '../src/domain/programTopics.mjs'
import { skillIcons } from '../src/domain/skillIcon.mjs'

const outline = (markup) =>
  splitProgram(markup)?.modules.map((module) => [module.number, module.title, module.topics])

test('Revit. Дизайн интерьера: разделы обычной строкой, заголовок программы дважды', () => {
  const program = splitProgram(
    [
      'Цель: дать представление.',
      '## Программа курса',
      '### ПРОГРАММА КУРСА',
      'Введение в Revit',
      '- BIM технологии в проектировании - Информационная модель здания.',
      '- Горячие клавиши.',
      'Основы архитектурного моделирования зданий',
      '- Стены. Способы создания, построения и редактирования.',
      'Дизайн',
      '- Размещение компонента, общие понятия и методы работы.',
    ].join('\n'),
  )
  assert.equal(program?.title, 'Программа курса')
  assert.equal(program?.intro, 'Цель: дать представление.')
  assert.deepEqual(
    program?.modules.map((module) => [module.number, module.title, module.topics]),
    [
      [1, 'Введение в Revit', 2],
      [2, 'Основы архитектурного моделирования зданий', 1],
      [3, 'Дизайн', 1],
    ],
  )
  assert.equal(programSize(program), '3 раздела · 4 темы')
})

test('«Программа курса» обычной строкой: подпись внутри раздела и темы до программы', () => {
  const program = splitProgram(
    [
      'Категория слушателей – проектировщики.',
      'Данный курс направлен на изучение следующих тем:',
      '- Трассировка;',
      'Программа курса',
      'Введение',
      '- Назначение.',
      'Создание оси дороги',
      'Трассировка оси дороги:',
      '- Инструмент Трасса',
      '- Элементы трассы',
    ].join('\n'),
  )
  assert.deepEqual(
    program?.modules.map((module) => [module.title, module.body]),
    [
      ['Введение', '- Назначение.'],
      ['Создание оси дороги', 'Трассировка оси дороги:\n\n- Инструмент Трасса\n- Элементы трассы'],
    ],
  )
  assert.match(program?.intro ?? '', /следующих тем:\n\n- Трассировка;$/)
})

test('разделы с двоеточием без заголовка программы, картинки — после неё', () => {
  const program = splitProgram(
    [
      'Курс разработан для специалистов.',
      'Вступительная часть:',
      '- Знакомство',
      'Модуль работы со стальными конструкциями:',
      '- Расчётная схема;',
      '![](/Beams%201.jpg)',
      '![](/Beams%202.jpg)',
    ].join('\n'),
  )
  assert.deepEqual(
    program?.modules.map((module) => module.title),
    ['Вступительная часть', 'Модуль работы со стальными конструкциями'],
  )
  assert.equal(program?.outro, '![](/Beams%201.jpg)\n\n![](/Beams%202.jpg)')
  assert.equal(program?.intro, 'Курс разработан для специалистов.')
})

test('главы, общее имя над разделом, требования посреди программы', () => {
  assert.deepEqual(
    outline(
      '## Программа курса\n### Краткое содержание курса\nОсновные возможности\nГлава 1. Основы работы\n- а\nГлава 2. Практика\n- б\n- в\nЗаключение',
    ),
    [
      [1, 'Основы работы', 1],
      [2, 'Практика', 2],
    ],
  )
  const pto = splitProgram(
    '## Программа курса\nВо время обучения освоите:\n- Чтение документации;\nДополнительно научитесь оформлять:\n- Исполнительную документацию\nТребования к слушателям:\n- Диплом инженера',
  )
  assert.equal(pto?.modules.length, 2)
  assert.equal(pto?.intro, 'Требования к слушателям:\n\n- Диплом инженера')
})

test('дни и главы заголовком второго уровня', () => {
  assert.deepEqual(
    outline('## Программа курса:\n## День 1\n- Керн\n- Шлам\n## День 2\n- Структуры'),
    [
      [1, 'День 1', 2],
      [2, 'День 2', 1],
    ],
  )
  assert.deepEqual(
    outline(
      'Описание.\n## 1. Введение\n### 1. 1. Интерфейс\n### 1. 2. Стены\n## 2. Трубы\n### 2. 1. Обход',
    ),
    [
      [1, 'Введение', 2],
      [2, 'Трубы', 1],
    ],
  )
})

test('одним списком — темы; длинные пункты делятся на раздел и темы', () => {
  const flat = splitProgram(
    '## Программа семинара:\n- Модель АР;\n- Воздуховоды;\n- Расчёт;\n- Листы.',
  )
  assert.equal(flat?.title, 'Программа семинара')
  assert.equal(flat?.flat, true)
  assert.deepEqual(
    flat?.modules.map((module) => module.title),
    ['Модель АР', 'Воздуховоды', 'Расчёт', 'Листы'],
  )
  assert.equal(programSize(flat), '4 темы')
  const long = splitProgram(
    `## Содержание курса\n${[1, 2, 3, 4].map((n) => `${n}. Основы ${n}. Создание проекта. Импорт моделей.`).join('\n')}`,
  )
  assert.equal(long?.flat, false)
  assert.equal(long?.modules[0]?.title, 'Основы 1')
  assert.equal(long?.modules[0]?.body, '- Создание проекта.\n- Импорт моделей.')
})

test('перечень, набранный то списком, то заголовком', () => {
  const lines = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
    n % 3 ? `${n}. Задача ${n}` : `### ${n}. Задача ${n}`,
  )
  assert.deepEqual(
    outline(`## Программа курса\n${lines.join('\n')}`)?.map((row) => row[0]),
    [1, 2, 3, 4, 5, 6, 7, 8],
  )
})

test('заголовок над перечнем и главы разных уровней', () => {
  const lines = [1, 2, 3, 4, 5, 6, 7, 8].map((n) =>
    n % 3 ? `${n}. Задача ${n}` : `### ${n}. Задача ${n}`,
  )
  assert.equal(outline(`## Программа курса\n### СПИСОК ЗАДАЧ\n${lines.join('\n')}`)?.length, 8)
  assert.deepEqual(
    outline('### 1. Введение\n- а\n### 2. Стены\n- б\n## 3. Колонны\n### 3. 1. Балки\n- в')?.map(
      (row) => row[1],
    ),
    ['Введение', 'Стены', 'Колонны'],
  )
})

test('программы нет: описание, условия экзамена, «уточняется»', () => {
  assert.equal(splitProgram('ArchiCAD — одна из лучших систем.\nЕщё абзац.'), null)
  assert.equal(splitProgram('Ваучер на экзамен.\nУсловия:\n- Срок 1 месяц;\nТел.: 8 (7172)'), null)
  assert.equal(
    splitProgram('О курсе.\n## Программа курса\n### Программа курса\nуточняется....'),
    null,
  )
})

test('тема: название и пояснение', () => {
  assert.deepEqual(splitTopic('Стены. Способы создания, построения и редактирования.'), {
    name: 'Стены',
    note: 'Способы создания, построения и редактирования',
  })
  assert.deepEqual(splitTopic('Двери. Окна. Размещение, настройка отображения.'), {
    name: 'Двери. Окна',
    note: 'Размещение, настройка отображения',
  })
  assert.deepEqual(splitTopic('Деформации и осадки: крены, прогибы;'), {
    name: 'Деформации и осадки',
    note: 'крены, прогибы',
  })
  assert.deepEqual(splitTopic('Крыши Выдавливанием - Мансарда.'), {
    name: 'Крыши Выдавливанием',
    note: 'Мансарда',
  })
  assert.equal(splitTopic('Подготовка планов ЭМ ком. помещений 1-го этажа').note, null)
  assert.equal(splitTopic('Навесные стены - витрины, витражи.').name, 'Навесные стены')
  assert.match(splitTopic('Перенос, Симметрия и т.д.').name, /т\.д\.$/)
})

test('подписи внутри раздела и строка о закрытом разделе', () => {
  const body = 'Создание проекта:\n\n- Связь с архитектурой\n- Уровни. Сетки осей'
  assert.deepEqual(topicGroups(body), [
    {
      title: 'Создание проекта',
      text: null,
      topics: [
        { name: 'Связь с архитектурой', note: null },
        { name: 'Уровни', note: 'Сетки осей' },
      ],
    },
  ])
  assert.equal(topicsPreview(body), 'Связь с архитектурой · Уровни')
})

test('капс старого сайта — обычными буквами, сокращения остаются', () => {
  assert.equal(calmCase('ОБЩИЕ СВЕДЕНИЯ О BIM'), 'Общие сведения о BIM')
  assert.equal(calmCase('РАЗДЕЛ ОВ И ВК'), 'Раздел ОВ и ВК')
  assert.equal(calmCase('Модель АР'), 'Модель АР')
  assert.equal(calmCase('СКС'), 'СКС')
})

test('значки «Чему научитесь» — по смыслу и без повторов', () => {
  const icons = skillIcons([
    'Рассчитывать нагрузки на плиту',
    'Составлять спецификации',
    'Оформлять чертежи',
    'Оформлять листы',
    'Создавать модель здания',
    'Проверять модель',
  ])
  assert.equal(new Set(icons).size, 6)
  assert.deepEqual(icons.slice(0, 3), ['calc', 'table', 'doc'])
})
