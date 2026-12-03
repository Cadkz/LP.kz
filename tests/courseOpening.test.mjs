import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_TRIES, openedLaunch, openingMail, pendingSteps } from '../src/domain/courseOpening.mjs'

const TODAY = '2026-12-03'
const day = (value) => `${value}T12:00:00.000Z`

const far = { id: 1, start: day('2027-04-10'), end: day('2027-04-20'), status: 'open' }
const near = { id: 2, start: day('2027-01-15'), end: day('2027-01-25'), status: 'open' }
const nearer = { id: 3, start: day('2026-12-20'), end: day('2026-12-25'), status: 'open' }

test('пока у курса только далёкие запуски — запись не открылась', () => {
  assert.equal(openedLaunch({ launch: 1 }, [far], TODAY), null)
})

test('«Открыть продажу раньше» у запуска резерва — открылся именно он', () => {
  const early = { ...far, earlySale: true }
  assert.equal(openedLaunch({ launch: 1 }, [nearer, early], TODAY)?.id, 1)
})

test('запуск резерва ещё далеко, но у курса есть открытый — ближайший из открытых', () => {
  assert.equal(openedLaunch({ launch: 1 }, [far, near, nearer], TODAY)?.id, 3)
  assert.equal(openedLaunch({ launch: null }, [near], TODAY)?.id, 2)
})

test('отменённый, пропавший из таблицы или уже идущий запуск не считается открытым', () => {
  const list = [
    { ...near, status: 'cancelled' },
    { ...nearer, missing: true },
    { id: 4, start: day('2026-12-01'), end: day('2026-12-10'), status: 'open' },
  ]
  assert.equal(openedLaunch({ launch: null }, list, TODAY), null)
})

test('что ещё сделать: ждёт или ошибка — повторяем, пока попытки не кончились', () => {
  assert.deepEqual(pendingSteps({ mail: 'pending', mailTries: 0, task: 'off' }), {
    mail: true,
    task: false,
  })
  assert.deepEqual(
    pendingSteps({ mail: 'failed', mailTries: MAX_TRIES, task: 'failed', taskTries: 1 }),
    { mail: false, task: true },
  )
  assert.deepEqual(pendingSteps({ mail: 'sent', task: 'sent' }), { mail: false, task: false })
})

test('письмо: курс, даты, ссылка; HTML экранирован', () => {
  const mail = openingMail({
    name: 'Алия <b>',
    course: 'Revit',
    period: '20–25 декабря',
    format: 'онлайн в Zoom',
    url: 'https://l-p.kz/courses/revit',
    phone: '+7 (701) 550-18-93',
  })
  assert.equal(mail.subject, 'Открылась запись: Revit')
  assert.match(mail.text, /Запись открыта: 20–25 декабря, онлайн в Zoom/)
  assert.match(mail.text, /Записаться: https:\/\/l-p\.kz\/courses\/revit/)
  assert.match(mail.text, /\+7 \(701\) 550-18-93/)
  assert.match(mail.html, /Алия &lt;b&gt;/)
  assert.doesNotMatch(mail.html, /<b>/)
})
