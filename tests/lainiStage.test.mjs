import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pickStageLaini } from '../src/domain/lainiStage.mjs'

test('окно чата открыто — Лайни страницы не показывается', () => {
  assert.equal(pickStageLaini({ chatOpen: true, current: 'a', visible: ['a', 'b'] }), null)
})

test('никого в экране — показывать некого, остаётся Лайни в углу', () => {
  assert.equal(pickStageLaini({ chatOpen: false, current: 'a', visible: [] }), null)
})

test('несколько в экране — показывается верхний', () => {
  assert.equal(pickStageLaini({ chatOpen: false, current: null, visible: ['a', 'b'] }), 'a')
})

test('уже показанный остаётся, пока он в экране, даже если выше появился другой', () => {
  assert.equal(pickStageLaini({ chatOpen: false, current: 'b', visible: ['a', 'b'] }), 'b')
})

test('показанный ушёл из экрана — эстафету берёт следующий', () => {
  assert.equal(pickStageLaini({ chatOpen: false, current: 'a', visible: ['b'] }), 'b')
})
