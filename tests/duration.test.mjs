import assert from 'node:assert/strict'
import { test } from 'node:test'
import { durationShort, durationText } from '../src/domain/duration.mjs'

test('часы из админки — одним видом, цифры те же', () => {
  for (const [raw, full, short] of [
    ['40 ак. часов', '40 академических часов', '40 ак. ч'],
    ['40 ак.часа', '40 академических часов', '40 ак. ч'],
    ['24 ак.часа', '24 академических часа', '24 ак. ч'],
    ['15 ак.ч.', '15 академических часов', '15 ак. ч'],
    ['40 ак. часов.', '40 академических часов', '40 ак. ч'],
    ['10 академических часов', '10 академических часов', '10 ак. ч'],
  ]) {
    assert.equal(durationText(raw), full)
    assert.equal(durationShort(raw), short)
  }
})

test('курс в записи: часы видео и уроки, как указал центр', () => {
  assert.equal(durationText('17 ч. видео, 31 урок'), '17 ч видео · 31 урок')
  assert.equal(durationShort('14 ч.видео, 22 урока'), '14 ч видео · 22 урока')
  assert.equal(durationShort('15 уроков'), '15 уроков')
})

test('не указана или уточняется', () => {
  assert.equal(durationShort(null), null)
  assert.equal(durationShort('уточняется'), null)
  assert.equal(durationText('уточняется'), 'Длительность уточняется')
  assert.equal(durationText('5 дней по 4 часа'), '5 дней по 4 часа')
})
