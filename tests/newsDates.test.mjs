import assert from 'node:assert/strict'
import { test } from 'node:test'
import { firstStart, onHomePage } from '../src/domain/newsDates.mjs'

// Начала настоящих новостей l-p.kz (аудит 28.12.2026, № 31).
const DECEMBER = {
  text: 'В декабре 2026 года стартуют три программы.\n\n7 декабря — Revit MEP\n\n15 декабря — Civil 3D\n\n## Январь 2027\n\n11 января — Revit для архитектора',
  published: '2026-12-04',
}

test('первый старт в новости: год ближайший после публикации, прошлое — не приглашение', () => {
  assert.equal(firstStart(DECEMBER.text, DECEMBER.published), '2026-12-07')
  assert.equal(firstStart('Старт — 18 января', '2026-11-16'), '2027-01-18')
  assert.equal(firstStart('23 ноября – 8 декабря — ближайший курс', '2026-10-06'), '2026-11-23')
  assert.equal(firstStart('С 13 по 24 июля пройдёт курс', '2026-07-03'), '2026-07-13')
  assert.equal(firstStart('Даты: 8 и 9 сентября 2026 года', '2026-08-04'), '2026-09-08')
  assert.equal(firstStart('Вебинар 27.01.2026 в 15:00', '2026-01-05'), '2026-01-27')
  // Рассказ о том, что уже было.
  assert.equal(firstStart('13 октября 2026 года центру исполнилось 20 лет', '2026-10-13'), null)
  assert.equal(firstStart('Зарегистрированы плательщиком НДС с 13.03.2026', '2026-03-16'), null)
  // Не даты.
  assert.equal(firstStart('В декабре 2026 года, 12 маяков, 31 февраля', '2026-01-04'), null)
})

test('на главной нет приглашений на прошедшие старты; срок из админки главнее', () => {
  const news = { ...DECEMBER, homeUntil: null }
  assert.equal(onHomePage(news, '2026-12-07'), true)
  assert.equal(onHomePage(news, '2026-12-08'), false)
  assert.equal(onHomePage({ ...news, homeUntil: '2027-01-11' }, '2026-12-29'), true)
  assert.equal(onHomePage({ ...news, homeUntil: '2026-12-05' }, '2026-12-06'), false)
  assert.equal(
    onHomePage({ text: 'Новый курс', published: '2026-01-01', homeUntil: null }, '2026-12-29'),
    true,
  )
})
