import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  invoiceDue,
  invoiceTime,
  kaspiInvoiceText,
  lastPayDay,
  payUntil,
  untilText,
  workHours,
} from '../src/domain/invoiceTime.mjs'

const HOURS = 'Пн–Пт, 9:00–18:00'
/** Время Астаны → дата. */
const at = (text) => new Date(`${text}:00+05:00`)

test('счёт Kaspi: рабочее время, утро, вечер пятницы, выходные', () => {
  assert.equal(invoiceTime(at('2026-12-25T13:10'), HOURS), 'сегодня до 18:00')
  assert.equal(invoiceTime(at('2026-12-25T07:30'), HOURS), 'сегодня после 9:00')
  assert.equal(invoiceTime(at('2026-12-25T19:00'), HOURS), 'в понедельник, 28 декабря, после 9:00')
  assert.equal(invoiceTime(at('2026-12-27T12:00'), HOURS), 'в понедельник, 28 декабря, после 9:00')
  // За полчаса до закрытия «сегодня» уже не обещаем.
  assert.equal(invoiceTime(at('2026-12-28T17:30'), HOURS), 'во вторник, 29 декабря, после 9:00')
})

test('счёт Kaspi: праздники и новый год', () => {
  // 1 и 2 января — праздники, 2-е — суббота: выходной переносится на понедельник 4-го.
  assert.equal(invoiceTime(at('2026-12-31T18:30'), HOURS), 'во вторник, 5 января 2027, после 9:00')
})

test('часы работы из «Контактов»', () => {
  assert.deepEqual(workHours('Пн–Сб, 10:00–19:30'), {
    days: [1, 2, 3, 4, 5, 6],
    open: 600,
    close: 1170,
  })
  assert.deepEqual(workHours(null), { days: [1, 2, 3, 4, 5], open: 540, close: 1080 })
  assert.deepEqual(workHours('по записи'), { days: [1, 2, 3, 4, 5], open: 540, close: 1080 })
})

test('последний день доплаты — накануне старта', () => {
  assert.equal(lastPayDay('2027-01-11', '2026-12-25'), '10 января 2027')
  assert.equal(lastPayDay('2027-01-11', '2027-01-05'), '10 января')
  assert.equal(lastPayDay('2027-01-11', '2027-01-11'), null)
  assert.equal(lastPayDay(null, '2027-01-11'), null)
})

test('дата доплаты заказа: одна на всех, если старты совпадают; иначе — у каждого курса своя', () => {
  const today = '2026-12-28'
  const one = [{ start: '2027-01-11', rest: 100 }]
  assert.equal(payUntil(one, today), '10 января 2027')
  // Курс, оплаченный сразу целиком, дату доплаты не сбивает.
  assert.equal(payUntil([...one, { start: '2027-03-01', rest: 0 }], today), '10 января 2027')
  assert.equal(payUntil([...one, { start: '2027-03-01', rest: 100 }], today), null)
  // Менеджер отметил часть суммы, брони не было: считаем по всем курсам.
  assert.equal(payUntil([{ start: '2027-01-11', rest: 0 }], today), '10 января 2027')
  assert.equal(payUntil(one, '2027-01-11'), null)
  assert.equal(payUntil([], today), null)
  assert.equal(untilText('10 января 2027'), 'не позже 10 января 2027')
  assert.equal(untilText(null), 'до старта')
})

test('срок счёта в кабинете: тот же день и час, что назвала корзина, от времени заказа (№ 38)', () => {
  const friday = at('2026-12-25T13:10')
  assert.deepEqual(invoiceDue(friday, HOURS, friday), { at: 'сегодня до 18:00', late: false })
  // После шести и на следующий день «сегодня» уже неправда: говорим день, срок прошёл.
  assert.deepEqual(invoiceDue(friday, HOURS, at('2026-12-25T18:30')), {
    at: 'сегодня до 18:00',
    late: true,
  })
  assert.deepEqual(invoiceDue(friday, HOURS, at('2026-12-26T10:00')), {
    at: 'в пятницу, 25 декабря, до 18:00',
    late: true,
  })
  // Заказ вечером пятницы: в субботу срок ещё впереди, в понедельник — «сегодня», во вторник прошёл.
  const evening = at('2026-12-25T19:00')
  const monday = 'в понедельник, 28 декабря, после 9:00'
  assert.deepEqual(invoiceDue(evening, HOURS, at('2026-12-26T10:00')), { at: monday, late: false })
  assert.deepEqual(invoiceDue(evening, HOURS, at('2026-12-28T10:00')), {
    at: 'сегодня после 9:00',
    late: false,
  })
  assert.deepEqual(invoiceDue(evening, HOURS, at('2026-12-29T10:00')), { at: monday, late: true })
})

test('что со счётом Kaspi: придёт или должен был прийти', () => {
  const order = { asked: at('2026-12-25T13:10'), hours: HOURS, phone: '+7 (701) 000-00-00' }
  assert.equal(
    kaspiInvoiceText({ ...order, now: at('2026-12-25T14:00') }),
    'Счёт придёт в Kaspi.kz на номер +7 (701) 000-00-00 сегодня до 18:00 — оплатите его в приложении. Для счёта нужен ваш ИИН: менеджер его попросит. Ответите сразу — счёт придёт в срок. Не пришёл — позвоните нам.',
  )
  assert.equal(
    kaspiInvoiceText({ ...order, credit: true, now: at('2026-12-27T14:00') }),
    'Счёт на рассрочку в Kaspi.kz должен был прийти на номер +7 (701) 000-00-00 в пятницу, 25 декабря, до 18:00. Счёта нет — позвоните нам.',
  )
})
