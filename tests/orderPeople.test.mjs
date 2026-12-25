import assert from 'node:assert/strict'
import { test } from 'node:test'
import { emptyPlaces, readPeople } from '../src/domain/orderPeople.mjs'

const ITEMS = [
  { id: 'a', path: 'pay', seats: 3, listeners: [{ name: 'Примерова Анна' }] },
  { id: 'b', path: 'reserve', seats: 2, listeners: [] },
]
const person = { name: 'Сериков Арман', phone: '8 701 111 22 33', email: 'Arman@firma.kz' }

test('свободные места: вписанные и резерв не считаются', () => {
  assert.equal(emptyPlaces(ITEMS), 2)
  assert.equal(emptyPlaces(null), 0)
})

test('сотрудников можно вписать частями; лишние строки и чужие курсы не принимаются', () => {
  const blank = { name: '', phone: '', email: '' }
  const read = readPeople({ a: [blank, person, person, person], b: [person], zzz: [person] }, ITEMS)
  assert.ok(read.ok)
  assert.deepEqual([...read.people.keys()], ['a'])
  assert.deepEqual(read.people.get('a'), [
    { name: 'Сериков Арман', phone: '+77011112233', email: read.people.get('a')[0].email },
  ])
})

test('неполная строка — ошибки у её полей; пустая форма — подсказка', () => {
  const bad = readPeople({ a: [{ name: 'Арман', phone: '', email: 'нет' }] }, ITEMS)
  assert.ok(!bad.ok)
  assert.deepEqual(Object.keys(bad.errors).sort(), ['a.0.email', 'a.0.name', 'a.0.phone'])
  const empty = readPeople({ a: [] }, ITEMS)
  assert.ok(!empty.ok && empty.errors.form)
  assert.ok(!readPeople(null, ITEMS).ok)
})
