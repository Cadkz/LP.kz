import assert from 'node:assert/strict'
import test from 'node:test'
import { newsTopic } from '../src/domain/newsTopic.mjs'

const topic = (title, excerpt = null, kind = 'news') => newsTopic({ kind, title, excerpt })

test('тема новости — из названий с сайта', () => {
  assert.equal(
    topic('SolidWorks: проектируйте детали, собирайте механизмы, выпускайте чертежи'),
    'Курс',
  )
  assert.equal(
    topic('От цифровой модели до рабочих чертежей КЖ: освойте LIRA-CAD (САПФИР) на практике'),
    'Курс',
  )
  assert.equal(
    topic(
      'Ваши навыки заслуживают большего, чем строчка в резюме: появились ваучеры на сертификацию Autodesk ACP',
    ),
    'Сертификация',
  )
  assert.equal(topic('Учебному центру «Лайн-Практик» - 20 лет!'), 'О центре')
  assert.equal(topic('ТОО «Лайн-Практик» стал официальным партнёром «Liraland Group»'), 'О центре')
  assert.equal(topic('Онлайн семинар «Dynamo для Autodesk Revit»'), 'Семинар')
  assert.equal(topic('Новый онлайн курс «Autodesk Fusion 360»: обучение 3D-моделированию'), 'Курс')
  assert.equal(topic('1С:Бухгалтерия без пробелов', 'Старт группы 23 ноября'), 'Курс')
})

test('акция и статья — по виду записи, непонятное — «Новость»', () => {
  assert.equal(topic('Скидка на курсы', null, 'promotion'), 'Акция')
  assert.equal(topic('Как выбрать курс', null, 'article'), 'Статья')
  assert.equal(topic('График работы в праздники'), 'Новость')
})
