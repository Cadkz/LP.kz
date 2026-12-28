import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  abandonedMessage,
  afterAttempt,
  cancelledMessage,
  canWhatsapp,
  groupsFromUpdates,
  manualPaidMessage,
  orderMessage,
  paidMessage,
  quietAt,
  requestMessage,
  splitMessage,
  telegramProblem,
  unpaidMessage,
} from '../src/domain/telegram.mjs'
import { telegramSummary } from '../src/domain/telegramSummary.mjs'

const order = {
  number: 'LP-20261215-ABCDE',
  test: true,
  items: [
    { title: 'Revit <MEP> & ОВ', launch: 'R-1, 15–28 декабря, онлайн', seats: 2, path: 'pay' },
    { title: 'SCAD Office', launch: null, seats: 1, path: 'request' },
  ],
  payment: 'Kaspi.kz',
  paying: true,
  total: 531_300,
  payNow: 40_000,
  rest: 491_300,
  buyer: { name: 'Иванов Иван Петрович', company: null, phone: '+77011234567', email: 'a@b.kz' },
  comment: null,
  promo: 'WEB10',
  adminUrl: 'https://l-p.kz/admin/collections/orders/1',
}

test('оплата: бронь, остаток, экранирование, кнопка WhatsApp с именем', () => {
  const { text, buttons } = paidMessage(order, {
    amount: 40_000,
    first: true,
    left: 491_300,
  })
  assert.match(text, /^✅ <b>Оплачена бронь: 40\s000 ₸<\/b>/)
  assert.match(text, /Revit &lt;MEP&gt; &amp; ОВ \(R-1, 15–28 декабря, онлайн, мест: 2\)/)
  assert.match(text, /Остаток до старта: 491\s300 ₸/)
  assert.match(text, /Тестовая копия сайта/)
  assert.equal(buttons.length, 2)
  assert.match(buttons[0]?.url ?? '', /^https:\/\/wa\.me\/77011234567\?text=/)
  assert.match(decodeURIComponent(buttons[0]?.url ?? ''), /Здравствуйте, Иван!/)
  assert.match(paidMessage(order, { amount: 1, first: true, left: 0 }).text, /^✅ <b>Оплата: 1 ₸/)
  // Доплата: в условиях заказа остаток есть, но он уже оплачен.
  const rest = paidMessage(order, { amount: 491_300, first: false, left: 0 }).text
  assert.match(rest, /^✅ <b>Доплата получена: 491\s300 ₸[\s\S]*Заказ оплачен полностью/)
  assert.doesNotMatch(rest, /Остаток|бронь/)
})

test('отметка менеджера: бронь, доплата с бонусами, отмена с причиной', () => {
  const mark = { amount: 40_000, method: 'Kaspi', by: 'Антон <b>', first: true, left: 1, bonus: 0 }
  const booking = manualPaidMessage(order, mark).text
  assert.match(booking, /часть оплаты получена: 40\s000 ₸[\s\S]*Осталось оплатить: 1 ₸/)
  assert.match(booking, /Отметил: Антон &lt;b&gt;/)
  const rest = manualPaidMessage(order, { ...mark, first: false, left: 0, bonus: 62_000 }).text
  assert.match(rest, /Доплата получена[\s\S]*оплачен полностью[\s\S]*Положено бонусов: 62\s000 ₸/)
  const cancel = { amount: 1000, by: 'Антон', reason: 'не тот заказ', what: 'cancel', left: 1000 }
  assert.match(cancelledMessage(order, cancel).text, /отменена: 1\s000 ₸[\s\S]*не тот заказ/)
  assert.match(
    cancelledMessage(order, { ...cancel, what: 'refund' }).text,
    /Деньги вернули клиенту/,
  )
})

test('заказ, заявка из корзины, неоплаченный заказ', () => {
  assert.match(orderMessage(order).text, /Новый заказ: 531\s300 ₸[\s\S]*Способ оплаты: Kaspi\.kz/)
  const request = orderMessage({ ...order, paying: false, payNow: 0, total: 0 }).text
  assert.match(request, /Новая заявка из корзины/)
  assert.doesNotMatch(request, /Способ оплаты|К оплате/)
  const unpaid = unpaidMessage(order, { mailed: false, payUrl: 'https://l-p.kz/pay/1?key=x' })
  assert.match(decodeURIComponent(unpaid.buttons[0]?.url ?? ''), /l-p\.kz\/pay\/1\?key=x/)
  assert.doesNotMatch(unpaid.text, /Письмо/)
})

test('заявка и программа курса', () => {
  const base = {
    number: 'LP-1',
    kind: 'program',
    kindLabel: 'Программа курса',
    test: false,
    course: 'AutoCAD',
    launch: null,
    seats: null,
    name: 'Анна',
    phone: '+77172123456',
    email: null,
    company: null,
    comment: null,
    chat: false,
    adminUrl: 'https://l-p.kz/admin',
  }
  const program = requestMessage(base)
  assert.match(program.text, /Скачали программу курса/)
  assert.deepEqual(
    program.buttons.map((button) => button.text),
    ['Открыть заявку'],
  )
  const signup = requestMessage({
    ...base,
    kind: 'corporate',
    kindLabel: 'Корпоративный запуск',
    phone: '+77771234567',
    name: 'Петров Анна',
    seats: 8,
    comment: 'x'.repeat(900),
  })
  assert.match(signup.text, /Новая заявка: корпоративный запуск/)
  assert.match(signup.text, /Человек: 8/)
  assert.ok(signup.text.length < 800)
  assert.match(decodeURIComponent(signup.buttons[0]?.url ?? ''), /Здравствуйте! Это/)
})

test('брошенная корзина: курсы, ссылка на корзину в WhatsApp', () => {
  const message = abandonedMessage({
    name: '',
    phone: '+77011234567',
    email: null,
    company: false,
    courses: ['Revit', 'SCAD'],
    total: 100_000,
    promo: null,
    mailed: true,
    restoreUrl: 'https://l-p.kz/cart?restore=abc',
    test: false,
  })
  assert.match(message.text, /Брошенная корзина: 100\s000 ₸[\s\S]*Имя не вписал/)
  assert.match(decodeURIComponent(message.buttons[0]?.url ?? ''), /cart\?restore=abc/)
})

test('городской номер — без WhatsApp; ночью — без звука', () => {
  assert.equal(canWhatsapp('+77172123456'), false)
  assert.equal(canWhatsapp('+77011234567'), true)
  assert.equal(canWhatsapp('+998901234567'), true)
  assert.equal(quietAt(new Date('2026-12-15T18:00:00Z')), true)
  assert.equal(quietAt(new Date('2026-12-15T02:59:00Z')), true)
  assert.equal(quietAt(new Date('2026-12-15T03:00:00Z')), false)
  assert.equal(quietAt(new Date('2026-12-15T16:59:00Z')), false)
})

test('группа из событий Telegram: добавили, убрали, супергруппа, личный чат', () => {
  const chat = { id: -10, type: 'group', title: 'Продажи' }
  const added = { my_chat_member: { chat, new_chat_member: { status: 'member' } } }
  const removed = { my_chat_member: { chat, new_chat_member: { status: 'kicked' } } }
  const personal = { message: { chat: { id: 5, type: 'private' } } }
  assert.deepEqual(groupsFromUpdates([personal, added]), [{ id: '-10', title: 'Продажи' }])
  assert.deepEqual(groupsFromUpdates([added, removed]), [])
  assert.deepEqual(groupsFromUpdates([added, { message: { chat, migrate_to_chat_id: -100 } }]), [
    { id: '-100', title: 'Продажи' },
  ])
  assert.deepEqual(groupsFromUpdates(null), [])
})

test('длинный текст — частями по строкам; попытки; ошибки словами', () => {
  const parts = splitMessage(Array.from({ length: 50 }, (_, i) => `строка ${i}`).join('\n'), 100)
  assert.ok(parts.length > 1 && parts.every((part) => part.length <= 100))
  assert.equal(parts.join('\n').split('\n').length, 50)
  const now = new Date('2026-12-15T05:00:00Z')
  assert.equal(afterAttempt(0, { ok: true, id: '7' }, now).state, 'sent')
  assert.equal(afterAttempt(2, { ok: false, error: 'x' }, now).attempts, 3)
  assert.match(telegramProblem(401, ''), /TELEGRAM_BOT_TOKEN/)
  assert.match(telegramProblem(403, ''), /убрали/)
})

test('сводка в Telegram: разделы с числом, пустые не показываем, длинный список обрезан', () => {
  const empty = {
    period: 'с 14.12 8:00 до 15.12 8:00',
    payments: [],
    debts: [],
    orders: [],
    requests: [],
    drafts: [],
    crmFailed: 0,
    adminUrl: 'https://l-p.kz/admin',
    test: false,
  }
  const quiet = telegramSummary(empty).text
  assert.match(quiet, /не было/)
  assert.doesNotMatch(quiet, /Заявки/)
  const full = telegramSummary({
    ...empty,
    requests: Array.from({ length: 17 }, (_, i) => ({
      number: `LP-${i}`,
      kind: 'Вопрос',
      name: 'Анна',
      phone: '+77011234567',
      course: null,
    })),
    crmFailed: 2,
  }).text
  assert.match(full, /Заявки: 17/)
  assert.match(full, /и ещё 2 — в админке/)
  assert.match(full, /<a href="https:\/\/wa\.me\/77011234567">WhatsApp<\/a>/)
  assert.match(full, /Не дошли до Битрикс24: 2/)
})
