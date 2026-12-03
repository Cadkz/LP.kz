import assert from 'node:assert/strict'
import test from 'node:test'
import { isMobilePhone, phoneLabel } from '../src/domain/phone.mjs'

test('phoneLabel: казахстанский номер в привычном виде', () => {
  assert.equal(phoneLabel('77015501893'), '+7 (701) 550-18-93')
  assert.equal(phoneLabel('87719365020'), '+7 (771) 936-50-20')
  assert.equal(phoneLabel('4930123456'), '+4930123456')
  assert.equal(phoneLabel(''), '')
})

test('isMobilePhone: мобильные 70x, 74x–77x, городские 71x', () => {
  assert.equal(isMobilePhone('+77719365020'), true)
  assert.equal(isMobilePhone('+77015501893'), true)
  assert.equal(isMobilePhone('+77172578028'), false)
})
