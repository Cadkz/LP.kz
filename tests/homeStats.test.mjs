import assert from 'node:assert/strict'
import { test } from 'node:test'
import { defaultStats, plural } from '../src/domain/homeStats.mjs'

test('годы считаются от 2006 и склоняются', () => {
  assert.equal(defaultStats(2026, 0)[0].value, '20 лет')
  assert.equal(defaultStats(2027, 0)[0].value, '21 год')
  assert.equal(defaultStats(2028, 0)[0].value, '22 года')
})

test('тренеры — только если есть на сайте, с правильной подписью', () => {
  assert.equal(defaultStats(2026, 0).length, 3)
  assert.deepEqual(defaultStats(2026, 38)[3], { value: '38', label: 'тренеров-практиков' })
  assert.equal(defaultStats(2026, 22)[3].label, 'тренера-практика')
  assert.equal(defaultStats(2026, 21)[3].label, 'тренер-практик')
})

test('склонение 11–14', () => {
  assert.equal(plural(11, 'год', 'года', 'лет'), 'лет')
  assert.equal(plural(12, 'год', 'года', 'лет'), 'лет')
})
