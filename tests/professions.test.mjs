import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isRecordedCourse } from '../src/domain/courseKind.mjs'
import { matchesSearch } from '../src/domain/courseSearch.mjs'
import {
  courseProfessions,
  PROFESSIONS,
  professionBySlug,
  professionInQuery,
  professionWords,
} from '../src/domain/professions.mjs'
import { searchAnswers } from '../src/domain/searchAnswers.mjs'

const who = (title, software = [], topics = []) => courseProfessions({ title, software, topics })
const REVIT = ['autodesk-revit']

test('профессия курса — по названию', () => {
  assert.deepEqual(who('Онлайн курс «Autodesk Revit для архитектора»', REVIT), ['arhitektor'])
  assert.deepEqual(who('Autodesk Revit Structure 2027', REVIT), ['konstruktor'])
  assert.deepEqual(who('Практикум «Autodesk Revit ОВ и ВК»', REVIT), ['inzhener-setey'])
  assert.deepEqual(who('Онлайн-курс «Civil 3D. Генплан»', ['civil-3d']), ['genplan-i-dorogi'])
  assert.deepEqual(who('Онлайн курс «1С:Бухгалтерия»'), ['buhgalter'])
  assert.deepEqual(who('Основы сметного дела с использованием сметной системы АВС'), ['smetchik'])
  assert.deepEqual(who('Полный онлайн курс «BIM-менеджер»', REVIT), ['bim-menedzher'])
  // «Основ», «курсов» заканчиваются на «ов» — это не раздел ОВ.
  assert.ok(!who('Основ курсов разделов').includes('inzhener-setey'))
})

test('общий курс программы подходит всем, кто в ней работает; чужое — никому', () => {
  assert.ok(who('Онлайн курс «AutoCAD. Основы работы»', ['autocad']).length >= 3)
  assert.deepEqual(who('Сертификация Autodesk Certified Professional (ACP)'), [])
})

test('целая тема каталога относится к профессии', () => {
  assert.deepEqual(who('Онлайн курс «SCAD office»', ['scad'], ['raschet-konstrukciy']), [
    'konstruktor',
  ])
})

test('профессию узнаём в поиске: начало слова, падеж, другое имя', () => {
  for (const [query, slug] of [
    ['конструктор', 'konstruktor'],
    ['констру', 'konstruktor'],
    ['курсы для сметчика', 'smetchik'],
    ['bim технологии', null],
    ['сметчик', 'smetchik'],
    ['бим', null],
    ['геодезист', 'geodezist'],
    ['revit', null],
    // Слово из названия курса — не профессия: иначе находились бы все курсы архитектора.
    ['интерьер', null],
    ['дизайн интерьера', null],
  ])
    assert.equal(professionInQuery(query)?.slug ?? null, slug, query)
  assert.equal(professionBySlug('konstruktor')?.title, 'Конструктор')
  assert.equal(professionBySlug('нет'), null)
  assert.ok(PROFESSIONS.length >= 6)
})

test('слова профессии находят курс в каталоге', () => {
  const names = ['Autodesk Revit Structure 2027', ...professionWords(['konstruktor']), 'сертификат']
  for (const query of ['конструктор', 'конструктору', 'revit конструктор', 'сертификаты revit'])
    assert.ok(matchesSearch(query, names), query)
  assert.ok(!matchesSearch('бухгалтер', names))
})

test('короткие ответы: очно, сертификат, рассрочка', () => {
  const titles = (query) => searchAnswers(query).map((item) => item.title)
  assert.deepEqual(titles('очно'), ['Очное обучение'])
  assert.deepEqual(titles('очные курсы'), ['Очное обучение'])
  assert.deepEqual(titles('сертификат'), ['Сертификаты и экзамены Autodesk'])
  assert.deepEqual(titles('рассрочка'), ['Рассрочка Kaspi'])
  assert.deepEqual(titles('конструктор'), ['Курсы для конструктора'])
  assert.deepEqual(titles('autocad'), [])
  // «точно», «срочно» — не «очно».
  assert.deepEqual(titles('срочно'), [])
})

test('курс в записи узнаётся по полному названию', () => {
  assert.ok(isRecordedCourse('Онлайн курс в записи «Отопление жилых зданий в Revit»'))
  assert.ok(isRecordedCourse('Онлайн курс от разработчика в записи "nanoCAD BIM ОПС"'))
  assert.ok(!isRecordedCourse('Онлайн курс «AutoCAD. Основы работы»'))
})
