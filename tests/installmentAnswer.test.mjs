import assert from 'node:assert/strict'
import { test } from 'node:test'
import { installmentAnswer, isInstallmentQuestion } from '../src/domain/installmentAnswer.mjs'
import { stepText } from '../src/domain/stepText.mjs'

const answer = (group, more = {}) =>
  installmentAnswer({ group, possible: true, recorded: false, ...more })
const sale = (offer) => ({ state: 'sale', installment: Boolean(offer?.monthly), offer })

test('платёж этой группы — теми же числами, что рядом с ценой', () => {
  const text = answer(sale({ monthly: 22107, months: 12, booking: 20000 }))
  assert.match(text, /22 107 ₸ в месяц, 12 месяцев/)
  assert.doesNotMatch(text, /части курсов/)
})

test('рассрочки нет, резерв, нет даты, запись — каждый раз про этот курс', () => {
  assert.equal(answer(null, { possible: false }), 'У этого курса рассрочки нет.')
  assert.match(
    answer(sale({ monthly: null, months: null, booking: 20000 })),
    /рассрочки нет.*забронировать/,
  )
  assert.match(
    answer({ state: 'reserve', installment: true, offer: null }),
    /когда откроется запись/,
  )
  assert.match(answer(null), /Цены у курса пока нет/)
  assert.match(answer(null, { recorded: true }), /сообщит менеджер/)
})

test('общий вопрос о рассрочке узнаётся', () => {
  assert.ok(isInstallmentQuestion('Можно ли оплатить в рассрочку?'))
  assert.ok(!isInstallmentQuestion('Можно ли оплатить от организации?'))
})

test('«Как проходит обучение» — про выбранную группу', () => {
  const step = {
    text: 'Занятия идут онлайн, вживую. Очно — по запросу и для компаний.',
    offline: 'Занятия идут очно.',
  }
  const online = { format: 'online', period: '1–5 февраля' }
  const offline = { format: 'offline', period: '7–20 июня' }
  assert.equal(stepText(step, online, [online]), step.text)
  assert.equal(stepText(step, null, []), step.text)
  assert.equal(stepText(step, offline, [online, offline]), 'Занятия идут очно.')
  assert.equal(stepText({ ...step, offline: null }, offline, [offline]), step.text)
  assert.equal(
    stepText(step, online, [online, offline]),
    'Занятия идут онлайн, вживую. Есть и очная группа: 7–20 июня.',
  )
})
