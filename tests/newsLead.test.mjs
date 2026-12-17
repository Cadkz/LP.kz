import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newsLead } from '../src/domain/newsLead.mjs'

const BODY = '**Создать** модель здания - только начало работы. Важнее подготовить её.\n\n## Раздел'

test('обрезанное начало текста — не анонс', () => {
  assert.equal(newsLead('Создать модель здания – только начало…', BODY), null)
  assert.equal(newsLead('Создать модель здания - только начало работы.', BODY), null)
})

test('свой анонс остаётся', () => {
  assert.equal(newsLead(' Открыли набор на январь. ', BODY), 'Открыли набор на январь.')
  assert.equal(newsLead('Анонс', null), 'Анонс')
  assert.equal(newsLead('', BODY), null)
  assert.equal(newsLead(null, BODY), null)
})
