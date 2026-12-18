import assert from 'node:assert/strict'
import test from 'node:test'
import { checkSurvey, reviewSignature, SURVEY_CHOICES } from '../src/domain/survey.mjs'

const FULL = {
  name: '  Иванова   Айгуль Сериковна ',
  company: 'ТОО «Проект»',
  position: 'Инженер',
  phone: '8 701 123 45 67',
  email: 'Aigul@Mail.KZ',
  expectations: SURVEY_CHOICES.expectations.options[0],
  level: 'Чужой вариант',
  skills: 'Первая строка\r\n\r\n\r\n  Вторая   строка  ',
  rateTrainer: 5,
  rateOrganization: '4',
  ratePlatform: 3,
  rateManager: 5,
  review: 'Всё понравилось',
  publishOk: true,
  videoOk: 'да',
}

test('анкета: полная проходит, лишнее чистится', () => {
  const { errors, value } = checkSurvey(FULL)
  assert.deepEqual(errors, {})
  assert.equal(value.name, 'Иванова Айгуль Сериковна')
  assert.equal(value.email, 'aigul@mail.kz')
  assert.equal(value.phone, '+77011234567')
  assert.equal(value.expectations, SURVEY_CHOICES.expectations.options[0])
  assert.equal(value.level, '', 'вариант не из списка не сохраняется')
  assert.equal(value.skills, 'Первая строка\n\nВторая строка')
  assert.equal(value.rateOrganization, 4)
  assert.equal(value.publishOk, true)
  assert.equal(value.videoOk, false, 'галочка — только true')
})

test('анкета: шаг проверяет только свои поля', () => {
  const empty = checkSurvey({}, 0).errors
  assert.deepEqual(Object.keys(empty).sort(), ['company', 'email', 'name', 'phone', 'position'])
  const second = checkSurvey({ ...FULL, rateTrainer: 0, review: '' }, 1).errors
  assert.deepEqual(Object.keys(second), ['rateTrainer'])
  const all = checkSurvey({ ...FULL, rateTrainer: 6, review: ' ' }).errors
  assert.deepEqual(Object.keys(all).sort(), ['rateTrainer', 'review'])
})

test('анкета: ФИО полностью, длина и служебные символы', () => {
  assert.ok(checkSurvey({ ...FULL, name: 'Айгуль' }).errors.name)
  assert.ok(checkSurvey({ ...FULL, company: 'а'.repeat(201) }).errors.company)
  assert.ok(checkSurvey({ ...FULL, review: 'а'.repeat(3001) }).errors.review)
  assert.ok(checkSurvey({ ...FULL, position: 'Инженер\u0007' }).errors.position)
})

test('подпись отзыва: фамилия и инициалы', () => {
  assert.equal(reviewSignature('Иванова Айгуль Сериковна'), 'Иванова А. С.')
  assert.equal(reviewSignature('Smith john'), 'Smith J.')
  assert.equal(reviewSignature('Петров'), 'Петров')
})

test('Telegram: анкета с низкой оценкой помечена', async () => {
  const { surveyMessage } = await import('../src/domain/telegram.mjs')
  const base = {
    name: 'Иванова <Айгуль>',
    course: 'AutoCAD',
    company: '',
    review: 'Хорошо',
    publishOk: true,
    videoOk: false,
    adminUrl: 'https://l-p.kz/admin',
  }
  const good = surveyMessage({ ...base, ratings: [['Работа преподавателя', 5]] })
  assert.match(good.text, /📝/)
  assert.match(good.text, /&lt;Айгуль&gt;/)
  assert.doesNotMatch(good.text, /видео/)
  const bad = surveyMessage({ ...base, ratings: [['Организация курса', 3]] })
  assert.match(bad.text, /низкая оценка/)
  assert.match(bad.text, /Организация курса: 3 ❗/)
})
