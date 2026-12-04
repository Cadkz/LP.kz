import assert from 'node:assert/strict'
import { test } from 'node:test'
import { whatsappLink, whatsappMessage } from '../src/domain/courseWhatsapp.mjs'

test('сообщение в WhatsApp: курс и старт', () => {
  assert.equal(
    whatsappMessage('', { course: 'Revit. Базовый', start: '14–18 декабря' }),
    'Здравствуйте! Вопрос по курсу «Revit. Базовый», старт 14–18 декабря.',
  )
  assert.equal(
    whatsappMessage(null, { course: 'Revit. Базовый' }),
    'Здравствуйте! Вопрос по курсу «Revit. Базовый».',
  )
  assert.equal(
    whatsappMessage('Добрый день! Интересует курс {курс}, даты: {старт}', { course: 'SCAD' }),
    'Добрый день! Интересует курс SCAD',
  )
})

test('ссылка wa.me с текстом', () => {
  assert.equal(whatsappLink(null, 'x'), null)
  assert.equal(
    whatsappLink('https://wa.me/7701', 'Вопрос «A»'),
    'https://wa.me/7701?text=%D0%92%D0%BE%D0%BF%D1%80%D0%BE%D1%81%20%C2%ABA%C2%BB',
  )
})
