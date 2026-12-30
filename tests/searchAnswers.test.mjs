import assert from 'node:assert/strict'
import { test } from 'node:test'
import { correctQuestion, courseQuery, searchAnswers } from '../src/domain/searchAnswers.mjs'

const FACTS = {
  phone: '8 (701) 000-00-00',
  address: 'г. Астана, ул. Выдуманная, 1',
  hours: 'Пн–Пт, 9:00–18:00',
  cancelDays: 5,
  times: ['19:00–21:30', '18:00–20:00', '09:00–12:00'],
}
const one = (query) => searchAnswers(query, FACTS)

test('на вопрос об условиях — готовый ответ и куда идти', () => {
  for (const [query, href, text] of [
    ['возврат', '/about/refund', /за 5 рабочих дней до старта или раньше.*20 %/],
    ['вернуть деньги', '/about/refund', /вернём всё/],
    ['адрес', '/contacts', /ул\. Выдуманная, 1/],
    ['телефон', '/contacts', /8 \(701\) 000-00-00/],
    ['цена', '/schedule', /за человека/],
    ['сколько стоит', '/schedule', /за человека/],
    ['скидка', '/about/payment', /бонусы/],
    ['договор', '/about/oferta', /оферта/],
    ['лицензия', '/companies', /только на время обучения/],
    ['вечером', '/schedule', /2 из 3 курсов/],
  ]) {
    const [first, ...rest] = one(query)
    assert.equal(first?.href, href, query)
    assert.match(`${first?.title} ${first?.note}`, text, query)
    assert.equal(rest.length, 0, query)
  }
})

test('нет данных — ответ без чисел, а не «undefined»', () => {
  for (const query of ['возврат', 'адрес', 'телефон', 'вечером'])
    assert.doesNotMatch(JSON.stringify(searchAnswers(query)), /undefined|null|NaN/, query)
})

test('названия курсов вопросами не считаются', () => {
  for (const query of ['revit', 'генплан', 'оценка', 'центр', 'сценарий', 'стоимостной'])
    assert.ok(!one(query).some((item) => item.href === '/about/refund'), query)
  assert.deepEqual(one('оценка'), [])
  assert.deepEqual(one('автокад'), [])
})

test('«цена revit» ищет Revit, а «адрес» курсов не ищет', () => {
  assert.equal(courseQuery('цена revit'), 'revit')
  assert.equal(courseQuery('сколько стоит автокад'), 'автокад')
  assert.equal(courseQuery('revit вечером'), 'revit')
  assert.equal(courseQuery('ревит с нуля'), 'ревит с нуля')
  for (const query of ['адрес', 'где вы находитесь', 'сколько стоит', 'телефон'])
    assert.equal(courseQuery(query), null, query)
})

test('опечатка в вопросе', () => {
  assert.equal(correctQuestion('возрат'), 'возврат')
  assert.equal(correctQuestion('лецензия'), 'лицензия')
  assert.equal(correctQuestion('возврат'), null)
})
