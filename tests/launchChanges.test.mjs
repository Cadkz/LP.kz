import assert from 'node:assert/strict'
import { test } from 'node:test'
import { launchLetter, refundLetter, transferLetter } from '../src/domain/changeLetter.mjs'
import {
  addChange,
  changeKind,
  changeVersion,
  knownState,
  launchState,
} from '../src/domain/launchChanges.mjs'
import { LINK_IN_CABINET, linkText } from '../src/domain/lessonLink.mjs'
import { paidLetter } from '../src/domain/paidLetter.mjs'
import { reminded } from '../src/domain/reminders.mjs'
import { checkHelp } from '../src/domain/student.mjs'

const launch = (start, extra = {}) =>
  launchState({
    start: `${start}T12:00:00.000Z`,
    end: '2027-01-29T12:00:00.000Z',
    time: '19:00–20:30',
    format: 'online',
    status: 'open',
    ...extra,
  })
const T1 = '2026-12-10T10:00:00.000Z'
const T2 = '2026-12-20T10:00:00.000Z'

test('перемены группы: каждому — то, чего он ещё не знает', () => {
  const a = launch('2027-01-11')
  const b = launch('2027-01-18')
  const c = launch('2027-01-25')
  // Тренер, цена, «набор закрыт» — не повод для письма.
  assert.deepEqual(addChange(null, a, launch('2027-01-11', { status: 'started' }), T1), [])
  const once = addChange(null, a, b, T1)
  const twice = addChange(once, b, c, T2)
  assert.equal(changeVersion(twice), T2)
  assert.equal(knownState(twice, '2026-12-01T00:00:00.000Z', c).start, '2027-01-11')
  assert.equal(knownState(twice, '2026-12-15T00:00:00.000Z', c).start, '2027-01-18')
  // О второй перемене написали — больше писать не о чем.
  assert.equal(changeKind(knownState(twice, T2, c), c), null)
  // Вернули прежние даты: кто знал их с самого начала — тому письма нет.
  const back = addChange(once, b, a, T2)
  assert.equal(changeKind(knownState(back, '2026-12-01T00:00:00.000Z', a), a), null)
  assert.equal(changeKind(knownState(back, '2026-12-15T00:00:00.000Z', a), a), 'move')
  const off = launch('2027-01-18', { status: 'cancelled' })
  assert.equal(changeKind(b, off), 'cancel')
  assert.equal(changeKind(off, off), null)
  assert.equal(changeKind(off, b), 'restore')
})

const base = {
  title: 'Revit',
  moved: true,
  startText: '18 января 2027',
  rows: [['Даты', '18–29 января 2027']],
  was: '11–22 января 2027, 19:00–20:30, онлайн',
  held: true,
  payer: true,
  left: null,
  link: linkText({ cabinet: true, booked: false, link: false }),
  cabinetUrl: 'https://site/cabinet',
  refundUrl: 'https://site/about/refund',
  calendar: [],
  phone: '8 (701) 000-00-00',
  number: 'LP-1',
}

test('письмо о переносе и отмене: деньги — тому, кто платил', () => {
  const move = launchLetter({ kind: 'move', ...base, note: 'Тренер заболел.' })
  assert.equal(move.subject, 'Старт курса перенесли: Revit, старт 18 января 2027')
  assert.match(move.text, /Раньше было: 11–22 января 2027/)
  assert.match(move.text, /платить заново не нужно[\s\S]*вернём все деньги/)
  assert.match(move.text, /Тренер заболел\./)
  const guest = launchLetter({ kind: 'move', ...base, payer: false })
  assert.doesNotMatch(guest.text, /деньги|платить/)
  const time = launchLetter({ kind: 'move', ...base, moved: false })
  assert.equal(time.subject, 'Расписание курса изменилось: Revit')
  const cancel = launchLetter({ kind: 'cancel', ...base })
  assert.match(cancel.text, /другую группу или вернуть все деньги без удержаний/)
  assert.match(cancel.text, /about\/refund/)
  assert.match(
    launchLetter({ kind: 'cancel', ...base, held: false }).text,
    /Платить за неё не нужно/,
  )
  assert.match(launchLetter({ kind: 'restore', ...base }).subject, /^Группа состоится/)
})

test('письмо о переводе и возврате', () => {
  const input = { ...base, people: [], held: true }
  assert.match(transferLetter(input).text, /Всё, что вы оплатили, засчитано/)
  const many = transferLetter({ ...input, people: ['Анна', 'Пётр'] })
  assert.match(many.subject, /^Слушателей перевели/)
  assert.match(many.text, /Кого: Анна, Пётр/)
  const refund = {
    titles: ['Revit'],
    amount: 200_000,
    came: 231_000,
    back: 200_000,
    method: 'kaspi',
    place: 'leave',
    people: [],
    left: null,
    phone: null,
    refundUrl: base.refundUrl,
    number: 'LP-1',
  }
  const gone = refundLetter(refund)
  assert.match(gone.subject, /^Вернули 200\s000 ₸: Revit$/)
  assert.match(gone.text, /Оплачено по заказу: 231\s000 ₸[\s\S]*Запись на курс отменена/)
  assert.match(refundLetter({ ...refund, place: 'keep' }).text, /Место на курсе остаётся за вами/)
  assert.match(
    refundLetter({ ...refund, place: 'again', left: 'К оплате: 5 ₸.' }).text,
    /К оплате: 5 ₸/,
  )
  assert.doesNotMatch(refundLetter({ ...refund, amount: 231_000, back: 231_000 }).text, /всего/)
})

test('ссылка на занятие: письмо об оплате и напоминание говорят одно — в кабинете', () => {
  const paid = paidLetter({
    number: 'LP-1',
    amount: 1,
    left: 0,
    cardMask: null,
    method: 'manual',
    company: false,
    test: false,
    courses: [{ title: 'Revit', startText: '11 января', online: true, rows: [] }],
    cabinetUrl: 'https://site/cabinet',
    payUrl: null,
    calendar: [],
  })
  const reminder = linkText({ cabinet: true, booked: false, link: false })
  for (const text of [paid.text, reminder]) assert.ok(text.includes(LINK_IN_CABINET))
  assert.doesNotMatch(reminder, /менеджер/)
  assert.match(linkText({ cabinet: true, booked: true, link: false }), /после полной оплаты/)
})

test('напоминание: группу перенесли — о новом дне напомним снова', () => {
  const now = { '7:2027-01-11:day': '2027-01-10T04:00:00.000Z' }
  assert.equal(reminded(now, 7, '2027-01-11', 'day'), true)
  assert.equal(reminded(now, 7, '2027-01-18', 'day'), false)
  assert.equal(reminded(now, 7, '2027-01-11', 'soon'), false)
  // Отметка без даты, до 28.12.2026: действует только для своего старта.
  const old = { '7:day': '2027-01-10T04:00:00.000Z' }
  assert.equal(reminded(old, 7, '2027-01-11', 'day'), true)
  assert.equal(reminded(old, 7, '2027-01-18', 'day'), false)
})

test('просьба из кабинета: отказ — можно без причины, перенос — с пожеланием, заказ — только там', () => {
  const phone = '+7 701 123-45-67'
  assert.deepEqual(checkHelp({ topic: 'refund', phone, message: '', order: 5 }).errors, {})
  assert.equal(checkHelp({ topic: 'refund', phone, message: '', order: 5 }).value.order, 5)
  assert.ok(checkHelp({ topic: 'transfer', phone, message: '', order: 5 }).errors.message)
  assert.equal(checkHelp({ topic: 'other', phone, message: 'Вопрос', order: 5 }).value.order, 0)
  assert.equal(checkHelp({ topic: 'refund', phone, message: '', order: 'x' }).value.order, 0)
})
