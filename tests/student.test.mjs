import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkHelp,
  checkPassword,
  checkProfile,
  checkSignup,
  firstName,
  helpTopic,
  namelessSeat,
  personKey,
  studentConsentPoints,
} from '../src/domain/student.mjs'

const EMAIL = 'aigul@mail.kz'
const PASSWORD = 'Весна в Астане'

test('регистрация: фамилия с именем, пароль и согласие обязательны, новости — по желанию', () => {
  const empty = checkSignup({ name: 'Айгуль' }, EMAIL).errors
  assert.ok(empty.name && empty.consent && empty.password)
  assert.deepEqual(
    checkSignup({ name: ' Иванова  Айгуль ', password: PASSWORD, consent: true }, EMAIL),
    { errors: {}, value: { name: 'Иванова Айгуль', password: PASSWORD, news: false } },
  )
  assert.ok(
    checkSignup({ name: 'Иванова Айгуль', password: PASSWORD, consent: 'true' }, EMAIL).errors
      .consent,
  )
  assert.deepEqual(
    checkSignup({ name: 'Әбдіқадыр Ғалымжан Қуанышұлы', password: PASSWORD, consent: true }, EMAIL)
      .errors,
    {},
  )
})

test('пароль: от 8 знаков, не из самых частых и не почта', () => {
  const problem = (value) => {
    const errors = {}
    checkPassword(value, EMAIL, errors)
    return errors.password
  }
  assert.equal(problem('Астана2026'), undefined)
  assert.equal(problem(' пробелы по краям '), undefined)
  for (const weak of ['', 'коротко', 12345678, '12345678', 'Password', 'aaaaaaaaa', EMAIL])
    assert.ok(problem(weak), String(weak))
  assert.ok(problem('x'.repeat(129)))
})

test('имя в шапке: из «Фамилия Имя Отчество» — имя', () => {
  assert.equal(firstName('Иванова Айгуль Сериковна'), 'Айгуль')
  assert.equal(firstName('  Айгуль '), 'Айгуль')
  assert.equal(firstName('Әбдіқадыр Ғалымжан Қуанышұлы'), 'Ғалымжан')
  assert.equal(firstName(''), '')
  assert.equal(firstName(`Петров ${'а'.repeat(25)}`), `${'а'.repeat(19)}…`)
})

test('имя в шапке: написали сначала имя — фамилия в шапку не попадает', () => {
  assert.equal(firstName('Сергей Пестриков'), 'Сергей')
  assert.equal(firstName('Пестриков Сергей'), 'Сергей')
  assert.equal(firstName('Марина Иванова'), 'Марина')
  assert.equal(firstName('Иванова Марина'), 'Марина')
  assert.equal(firstName('Сергей Иванович Петров'), 'Сергей')
  assert.equal(firstName('Асель Ким'), 'Асель')
  assert.equal(firstName('Серікбай Аян'), 'Аян')
  // По словам не понять — порядок, как просит форма.
  assert.equal(firstName('Асель Жумабек'), 'Жумабек')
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
