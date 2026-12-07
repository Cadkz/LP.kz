import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fixOfficeAddress } from '../src/domain/officeAddress.mjs'

test('старый адрес Абылай-хана в текстах страниц → Пушкина, 6/1', () => {
  assert.equal(
    fixOfficeAddress('Фактический адресгород Астана, район Байконур, пр.Абылай-хана, 27, 2 этаж'),
    'Фактический адресгород Астана, район Байконур, ул. Пушкина, д. 6/1',
  )
  assert.equal(fixOfficeAddress('г. Астана , пр.Абылай-хана, 27'), 'г. Астана, ул. Пушкина, д. 6/1')
  assert.equal(fixOfficeAddress('пр. Абылай\\-хана, 27'), 'ул. Пушкина, д. 6/1')
  assert.equal(fixOfficeAddress('ул. Пушкина, д.6/1, ВП-1'), 'ул. Пушкина, д.6/1, ВП-1')
})
