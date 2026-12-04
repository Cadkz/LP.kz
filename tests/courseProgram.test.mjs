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
  assert.match(program.modules[0]?.body ?? '', /^- Концепция BIM[\s\S]*Создание проекта:/)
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
