import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courseTitle, pageTitle, TITLE_MAX } from '../src/domain/seoTitle.mjs'

test('курс: название вперёд, формат словами, без «Онлайн курс «…»»', () => {
  assert.equal(
    courseTitle('Онлайн курс «AutoCAD. Основы работы»', null, ['online']),
    'AutoCAD. Основы работы — онлайн-курс | Лайн-Практик',
  )
  assert.equal(
    courseTitle('Онлайн курс «AutoCAD. Основы работы»', null, ['offline', 'online']),
    'AutoCAD. Основы работы — курс в Астане и онлайн | Лайн-Практик',
  )
  assert.equal(
    courseTitle('Онлайн курс от разработчика в записи «Платформа nanoCAD»', null, ['online']),
    'Платформа nanoCAD — курс в записи | Лайн-Практик',
  )
})

test('курс: в конце отрезается имя центра, потом формат, название — никогда', () => {
  const long = 'Моделирование архитектурного и конструктивного разделов'
  assert.equal(courseTitle(long, null, ['online']), `${long} — онлайн-курс`)
  const longer = `${long} по облакам точек в Revit`
  assert.equal(courseTitle(longer, null, ['online']), longer)
})

test('семинар и сертификация курсом не называются', () => {
  assert.equal(
    courseTitle('Онлайн семинар «Создание системы пожаротушения»', null, ['online']),
    'Онлайн семинар «Создание системы пожаротушения» — Лайн-Практик',
  )
})

test('обычная страница: полное имя центра, если помещается', () => {
  assert.equal(pageTitle('Контакты'), 'Контакты — Учебный центр «Лайн-Практик»')
  const news = 'Приглашаем на вебинар по новым возможностям Revit'
  assert.equal(pageTitle(news), `${news} — Лайн-Практик`)
  assert.ok(pageTitle(news).length <= TITLE_MAX)
})
