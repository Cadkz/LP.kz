import assert from 'node:assert/strict'
import { test } from 'node:test'
import { textRows } from '../src/domain/textRows.mjs'

test('текст делится по «## », подзаголовки «### » остаются внутри строки', () => {
  const rows = textRows(
    'Вступление.\n\n## Реквизиты:\n\nБИН\n\n### Банк\n\nСчёт\n\n## Оплата\n\nКартой',
  )
  assert.deepEqual(rows, [
    { title: null, body: 'Вступление.' },
    { title: 'Реквизиты', body: 'БИН\n\n### Банк\n\nСчёт' },
    { title: 'Оплата', body: 'Картой' },
  ])
  assert.deepEqual(textRows(null), [])
})
