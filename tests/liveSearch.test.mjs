import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isRecordedCourse } from '../src/domain/courseKind.mjs'
import { correctQuery, levelWords, oneTypo } from '../src/domain/courseSearch.mjs'
import { shortCourseTitle } from '../src/domain/courseTitle.mjs'
import { courseProfessions } from '../src/domain/professions.mjs'
import { programGroup } from '../src/domain/programGroup.mjs'
import { similarCourses } from '../src/domain/similarCourses.mjs'
import { rankSearch } from '../src/domain/siteSearch.mjs'
import { COURSES, SOFTWARE, TOPICS } from './data/liveCourses.mjs'

const all = COURSES.map((course) => ({
  ...course,
  shortTitle: shortCourseTitle(course.title, null),
  professions: courseProfessions({
    title: course.title,
    topics: course.topics.map((id) => TOPICS[id][0]),
    software: course.software.map((id) => SOFTWARE[id][0]),
  }),
  state: course.next?.state ?? null,
  own: levelWords(course.level),
  names: [
    ...course.software.map((id) => SOFTWARE[id][1]),
    ...course.topics.map((id) => TOPICS[id][1]),
  ],
})).sort((a, b) => {
  // Как в каталоге (getCatalog): сначала ближайший старт, потом по названию.
  if (a.next && b.next) return a.next.start.localeCompare(b.next.start)
  if (a.next || b.next) return a.next ? -1 : 1
  return a.title.localeCompare(b.title, 'ru')
})
const texts = all.flatMap((course) => [course.title, ...course.names, ...course.own])
const search = (query) => rankSearch(correctQuery(query, texts) ?? query, all)
const slugs = (query) => search(query).map((course) => course.slug)
const REVIT = 'autodesk-revit-arhitektora'

test('опечатки и разговорные названия находят то же, что правильное написание', () => {
  for (const [query, same] of [
    ['автокат', 'autocad'],
    ['автокад', 'autocad'],
    ['revti', 'revit'],
    ['рвит', 'revit'],
    ['3д макс', '3ds max'],
    ['3dmax', '3ds max'],
    ['солид', 'solidworks'],
    ['бим', 'bim'],
    ['овик', 'ов и вк'],
    ['1c', '1с'],
    ['архитиктура', 'архитектура'],
    ['курсы ревита', 'revit'],
    ['генеральный план', 'генплан'],
  ]) {
    assert.ok(slugs(query).length, query)
    assert.deepEqual(slugs(query), slugs(same), query)
  }
  assert.match(slugs('робот')[0], /evrokodov-en-1992-1993/)
})

test('корень слова, уровень, открытая запись выше', () => {
  assert.equal(slugs('ревит архитектура')[0], REVIT)
  assert.ok(slugs('с нуля').length > 40)
  assert.equal(slugs('ревит с нуля')[0], REVIT)
  const states = search('ревит с нуля').map((course) => course.state)
  assert.equal(states.lastIndexOf('sale') < states.indexOf(null), true)
})

test('точные запросы не хуже: каждый курс находится по своему названию и ничего не «исправлено»', () => {
  for (const course of all) {
    const query = shortCourseTitle(course.title, null).slice(0, 80)
    assert.equal(correctQuery(query, texts), null, query)
    const found = slugs(query)
    assert.ok(found.indexOf(course.slug) >= 0 && found.indexOf(course.slug) < 6, query)
  }
  // «Ов» — раздел, а не окончание слова «основ».
  assert.ok(slugs('ов').length < 6)
  assert.equal(slugs('nanocad').length, 12)
  assert.equal(slugs('лира').length, 10)
})

test('чего нет — того нет: чужое не подставляем', () => {
  for (const query of ['абракадабра', 'python', 'экскаватор', 'тендеры', 'кран'])
    assert.deepEqual(slugs(query), [], query)
  assert.ok(oneTypo('автокат', 'автокад'))
  assert.ok(oneTypo('revti', 'revit'))
  assert.ok(!oneTypo('план', 'кран'))
  assert.ok(!oneTypo('автобус', 'автокад'))
})

const hint = (slug) =>
  programGroup(
    all.find((course) => course.slug === slug),
    all,
  )?.slug ?? null

test('«Похожий курс уже с датой» — про то же самое (№ 18)', () => {
  for (const [slug, expected] of [
    ['autodesk-civil-3d-proektirovanie-generalnyh-planov', 'civil-3d-genplan'],
    [
      'autodesk-revit-kak-razrabatyvat-plaginy-c-pomoschyu-ii-esli',
      'seminar-dynamo-proektirovschikov-avtomatizaciya-zadach',
    ],
    ['seminar-vse-o-sovmestnoy-rabote-revit', 'polnyy-bim-menedzher'],
    ['intensiv-rabota-metallicheskimi-konstrukciyami-km-uzly', 'autodesk-revit-structure-2027'],
    ['seminar-sozdanie-sistemy-pozharotusheniya', 'praktikum-autodesk-revit-ov-vk'],
    [
      'civil-3d-proektirovanie-avtomobilnyh-dorog',
      'proektirovanie-avtomobilnyh-dorog-autodesk-civil-3d',
    ],
    ['revit-arhitektora-revit-architecture', REVIT],
    // Похожего с датой нет — молчим.
    ['autodesk-civil-3d-zheleznye-dorogi', null],
    ['1s-predpriyatie-8-upravlenie-torgovley-kazahstana', null],
    ['ekspress-razrabotka-proektov-organizacii-stroitelstva', null],
    // Общий курс с нуля: продвинутый по одному разделу его не заменит.
    ['autodesk-civil-3d-osnovy', null],
  ])
    assert.equal(hint(slug), expected, slug)
  // Все подсказки каталога просмотрены 29.12.2026: 39 из 46 прежних остались или исправлены, 7 сняты.
  const dateless = all.filter((course) => !course.next && !isRecordedCourse(course.title))
  assert.equal(dateless.filter((course) => hint(course.slug)).length, 39)
})

test('«Похожие курсы»: сначала про то же самое, потом остальная программа', () => {
  const of = (slug) =>
    similarCourses(
      all.find((course) => course.slug === slug),
      all,
    )
  for (const course of of(REVIT)) assert.match(course.title, /архитект/iu)
  assert.equal(of('autodesk-civil-3d-proektirovanie-generalnyh-planov')[0].slug, 'civil-3d-genplan')
})
