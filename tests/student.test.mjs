import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkHelp,
  checkProfile,
  checkSignup,
  helpTopic,
  namelessSeat,
  personKey,
  studentConsentPoints,
} from '../src/domain/student.mjs'

test('регистрация: фамилия с именем и согласие обязательны, новости — только по желанию', () => {
  const empty = checkSignup({ name: 'Айгуль' }).errors
  assert.ok(empty.name && empty.consent)
  assert.deepEqual(checkSignup({ name: ' Иванова  Айгуль ', consent: true }), {
    errors: {},
    value: { name: 'Иванова Айгуль', news: false },
  })
  assert.ok(checkSignup({ name: 'Иванова Айгуль', consent: 'true' }).errors.consent)
  assert.deepEqual(checkSignup({ name: 'Әбдіқадыр Ғалымжан Қуанышұлы', consent: true }).errors, {})
})

test('профиль: телефон, город и дата рождения могут быть пустыми', () => {
  const today = '2026-12-17'
  const profile = (patch) => checkProfile({ name: 'Иванова Айгуль', ...patch }, today)
  assert.deepEqual(profile({}), {
    errors: {},
    value: { name: 'Иванова Айгуль', phone: '', city: '', birthday: null, news: false },
  })
  assert.equal(profile({ birthday: '1971-02-28' }).value.birthday, '1971-02-28')
  for (const birthday of ['1971-02-30', '2026-12-17', '1800-01-01', '28.02.1971'])
    assert.ok(profile({ birthday }).errors.birthday, birthday)
  assert.equal(profile({ phone: '8 701 123 45 67' }).value.phone, '+77011234567')
  assert.ok(profile({ phone: '123' }).errors.phone)
})

test('обращение: тема из списка, текст обязателен, кроме удаления данных', () => {
  assert.equal(helpTopic('toString'), 'other')
  assert.equal(helpTopic(['find']), 'other')
  assert.ok(checkHelp({ topic: 'find', phone: '+77011234567' }).errors.message)
  assert.deepEqual(checkHelp({ topic: 'delete', phone: '+77011234567' }).errors, {})
})

test('один человек или разные: регистр, «ё» и пробелы не важны', () => {
  assert.equal(personKey('Семёнов  Пётр'), personKey('семенов петр '))
  assert.notEqual(personKey('Семёнов Пётр'), personKey('Семёнова Пётр'))
  assert.ok(namelessSeat('Слушатель 2 (не указан)'))
})

test('согласие называет центр и БИН', () => {
  const [who] = studentConsentPoints({ name: 'ТОО «Лайн-Практик»', bin: '123456789012' })
  assert.match(who, /Лайн-Практик.*123456789012/)
})
