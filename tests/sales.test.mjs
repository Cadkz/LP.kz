import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  abandonedLead,
  draftDue,
  greetingName,
  readDraft,
  whatsappLink,
} from '../src/domain/abandonedCart.mjs'
import { analyticsProblem, counterId } from '../src/domain/analytics.mjs'
import { leadComment, toBitrix24Rows } from '../src/domain/bitrix24.mjs'
import { emailOptional } from '../src/domain/cartOrder.mjs'
import { googleCalendarLink, icsFile, parseLessonTime } from '../src/domain/eventCalendar.mjs'
import { launchPrice, seatsHint, seatsLeft } from '../src/domain/launchOffer.mjs'
import { morningSummary } from '../src/domain/morningSummary.mjs'
import {
  normalizePromo,
  promoBase,
  promoFits,
  promoLabel,
  promoProblem,
} from '../src/domain/promo.mjs'
import { dueReminders, summaryDue, summarySince } from '../src/domain/reminders.mjs'

const promo = {
  code: 'WEB10',
  active: true,
  kind: 'percent',
  value: 10,
  validFrom: '2026-12-01',
  validUntil: '2026-12-31',
  maxUses: 5,
  uses: 0,
  courses: [],
}

test('промокод: код, срок, лимит, скидка', () => {
  assert.equal(normalizePromo(' web 10 '), 'WEB10')
  assert.equal(normalizePromo('ab'), '')
  assert.equal(normalizePromo('скидка'), '')
  assert.equal(promoProblem(promo, '2026-12-15'), null)
  assert.match(promoProblem(null, '2026-12-15') ?? '', /нет/)
  assert.match(promoProblem(promo, '2026-11-30') ?? '', /01\.12\.2026/)
  assert.match(promoProblem(promo, '2027-01-01') ?? '', /закончился/)
  assert.match(promoProblem({ ...promo, uses: 5 }, '2026-12-15') ?? '', /максимальное/)
  assert.match(promoProblem({ ...promo, active: false }, '2026-12-15') ?? '', /не действует/)
  assert.equal(promoBase(230_000, promo), 207_000)
  assert.equal(promoBase(99_999, promo), 90_000)
  assert.equal(promoBase(230_000, { kind: 'amount', value: 20_000 }), 210_000)
  assert.equal(promoBase(10_000, { kind: 'amount', value: 20_000 }), 1)
  assert.equal(promoFits(promo, 7), true)
  assert.equal(promoFits({ courses: [3] }, 7), false)
  assert.equal(promoLabel(promo), '−10 %')
  assert.match(promoLabel({ kind: 'amount', value: 20000 }), /^−20\s000 ₸ с каждого места$/)
})

test('ранняя цена и свободные места', () => {
  const launch = { price: 230_000, earlyPrice: 200_000 }
  assert.deepEqual(launchPrice(launch, '2026-12-20', '2026-12-15'), {
    price: 200_000,
    regular: 230_000,
    until: '2026-12-20',
  })
  assert.equal(launchPrice(launch, '2026-12-20', '2026-12-20').price, 200_000)
  assert.equal(launchPrice(launch, '2026-12-20', '2026-12-21').price, 230_000)
  assert.equal(
    launchPrice({ price: 230_000, earlyPrice: 250_000 }, '2027-01-01', '2026-12-15').regular,
    null,
  )
  assert.equal(launchPrice(launch, '', '2026-12-15').price, 230_000)
  assert.equal(seatsLeft(null), null)
  assert.equal(seatsLeft(3), 3)
  assert.equal(seatsHint(null), null)
  assert.equal(seatsHint(10), null)
  assert.equal(seatsHint(5), 'Осталось 5 мест')
  assert.equal(seatsHint(3), 'Осталось 3 места')
  assert.equal(seatsHint(1), 'Осталось одно место')
  assert.equal(seatsHint(0), 'Мест нет')
})

test('календарь: время, .ics и Google', () => {
  assert.deepEqual(parseLessonTime('19:00–20:30'), { start: 1140, end: 1230 })
  assert.deepEqual(parseLessonTime('с 10.00 до 13.00'), { start: 600, end: 780 })
  assert.deepEqual(parseLessonTime('10:00'), { start: 600, end: null })
  assert.equal(parseLessonTime('вечер'), null)
  const event = {
    uid: 'LP-1-5@l-p.kz',
    title: 'Курс «Revit» — первое занятие',
    day: '2026-12-15',
    time: '19:00–20:30',
    details: 'Ссылка, Zoom; вход',
    location: 'Онлайн',
  }
  const ics = icsFile([event], new Date('2026-12-14T10:00:00Z'))
  assert.match(ics, /DTSTART:20261215T140000Z/)
  assert.match(ics, /DTEND:20261215T153000Z/)
  assert.ok(ics.includes('DESCRIPTION:Ссылка\\, Zoom\\; вход'))
  assert.ok(ics.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75))
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'))
  const allDay = icsFile([{ ...event, time: null }], new Date())
  assert.match(allDay, /DTSTART;VALUE=DATE:20261215/)
  assert.match(allDay, /DTEND;VALUE=DATE:20261216/)
  assert.match(googleCalendarLink(event), /dates=20261215T140000Z%2F20261215T153000Z/)
})

test('напоминания о старте и утренняя сводка', () => {
  const launch = { start: '2026-12-16', time: '19:00–20:30', sent: {} }
  // 15.12 9:00 по Астане = 04:00 UTC — накануне.
  assert.deepEqual(dueReminders(launch, new Date('2026-12-15T04:00:00Z')), ['day'])
  assert.deepEqual(dueReminders(launch, new Date('2026-12-15T02:00:00Z')), [])
  assert.deepEqual(
    dueReminders({ ...launch, sent: { day: true } }, new Date('2026-12-15T04:00:00Z')),
    [],
  )
  // 16.12 17:30 по Астане — за полтора часа до 19:00.
  assert.deepEqual(dueReminders(launch, new Date('2026-12-16T12:30:00Z')), ['soon'])
  assert.deepEqual(dueReminders(launch, new Date('2026-12-16T09:00:00Z')), [])
  // Без времени — утром дня старта.
  assert.deepEqual(dueReminders({ ...launch, time: null }, new Date('2026-12-16T04:00:00Z')), [
    'soon',
  ])
  assert.equal(summaryDue(null, new Date('2026-12-15T03:05:00Z')), true)
  assert.equal(summaryDue('2026-12-15', new Date('2026-12-15T03:05:00Z')), false)
  assert.equal(summaryDue(null, new Date('2026-12-15T02:55:00Z')), false)
  assert.equal(
    summarySince(new Date('2026-12-15T03:05:00Z')).toISOString(),
    '2026-12-14T03:00:00.000Z',
  )
})

test('брошенная корзина: черновик, срок, лид с WhatsApp', () => {
  const token = '3f1c2b9a-1d2e-4f5a-8b6c-7d8e9f0a1b2c'
  assert.equal(readDraft({ token, buyer: { phone: '123' } }), null)
  assert.equal(readDraft({ token: 'x', buyer: { phone: '+7 701 123 45 67' } }), null)
  const draft = readDraft({
    token,
    buyer: { phone: '8 701 123 45 67', email: 'bad', name: ' Иван ' },
  })
  assert.equal(draft?.phone, '+77011234567')
  assert.equal(draft?.email, '')
  assert.equal(draft?.name, 'Иван')
  const now = new Date('2026-12-15T10:00:00Z')
  assert.equal(draftDue({ state: 'open', updatedAt: '2026-12-15T08:59:00Z' }, now, 60), true)
  assert.equal(draftDue({ state: 'open', updatedAt: '2026-12-15T09:30:00Z' }, now, 60), false)
  assert.equal(draftDue({ state: 'open', updatedAt: '2026-12-13T09:30:00Z' }, now, 60), false)
  assert.equal(draftDue({ state: 'ordered', updatedAt: '2026-12-15T08:00:00Z' }, now, 60), false)
  assert.match(whatsappLink('+77011234567', 'Привет'), /^https:\/\/wa\.me\/77011234567\?text=/)
  assert.equal(greetingName('Иванов Иван Петрович'), 'Иван')
  assert.equal(greetingName('Анна'), 'Анна')
  const lead = abandonedLead({
    key: `draft:${token}`,
    number: 'LP-20261215-ABCDE',
    name: 'Иванов Иван',
    phone: '+77011234567',
    email: '',
    company: false,
    courses: ['Revit. Базовый'],
    total: 265_650,
    restoreUrl: `https://l-p.kz/cart?restore=${token}`,
    at: now.toISOString(),
    page: '/cart',
  })
  assert.equal(lead.kind, 'abandoned')
  assert.equal(lead.totalKzt, '265650')
  const comment = leadComment(lead)
  assert.match(comment, /wa\.me\/77011234567/)
  assert.match(comment, /cart\?restore=/)
  assert.match(comment, /не оформил/)
  assert.deepEqual(toBitrix24Rows(lead), [])
})

test('аналитика: номера счётчиков', () => {
  assert.equal(counterId('metrika', ' 9876 5432 '), '98765432')
  assert.equal(counterId('ga4', 'g-abc123xyz'), 'G-ABC123XYZ')
  assert.equal(counterId('meta', 'abc'), '')
  assert.equal(analyticsProblem('ga4', ''), null)
  assert.match(analyticsProblem('ga4', 'UA-123') ?? '', /G-/)
})

test('почта в корзине необязательна только у заявок без дат', () => {
  assert.equal(emailOptional([{ path: 'request' }]), true)
  assert.equal(emailOptional([{ path: 'request' }, { path: 'reserve' }]), false)
  assert.equal(emailOptional([{ path: 'pay' }]), false)
  assert.equal(emailOptional([]), false)
})

test('утренняя сводка: тема и строки', () => {
  const mail = morningSummary({
    period: 'с 14.12 8:00 до 15.12 8:00',
    payments: [
      {
        number: 'LP-1',
        amount: 20_000,
        how: 'картой',
        left: 245_650,
        courses: 'Revit',
        buyer: 'Иванов',
        phone: '+77011234567',
        promo: 'WEB10',
      },
    ],
    debts: [
      {
        number: 'LP-0',
        left: 100_000,
        start: '17.12',
        courses: 'SCAD',
        buyer: 'Петров',
        phone: '+77010000000',
      },
    ],
    orders: [
      {
        number: 'LP-1',
        buyer: 'Иванов',
        phone: '+77011234567',
        courses: 'Revit',
        total: 265_650,
        waiting: false,
        payment: 'Картой онлайн',
        promo: 'WEB10',
      },
      {
        number: 'LP-2',
        buyer: 'ТОО «Ромашка»',
        phone: '+77017654321',
        courses: 'AutoCAD',
        total: 200_000,
        waiting: true,
        payment: 'Счёт на оплату',
        promo: null,
      },
    ],
    requests: [
      { number: 'LP-3', kind: 'Программа курса', name: 'Анна', phone: '+7', course: 'Revit' },
    ],
    drafts: [{ name: '', phone: '+7', courses: 'SCAD', total: 0, ordered: false }],
    crmFailed: 1,
    adminUrl: 'https://l-p.kz/admin',
    test: false,
  })
  assert.match(mail.subject, /оплат 1 на 20\s000 ₸, заказов 2, заявок 1, брошенных корзин 1/)
  assert.match(mail.text, /LP-1: 20\s000 ₸ \(картой, осталось 245\s650 ₸\)/)
  assert.match(mail.text, /остаток не доплачен: 1\n— LP-0: осталось 100\s000 ₸, старт 17\.12/)
  assert.match(mail.text, /ждём оплату: 1\n— LP-2/)
  assert.match(mail.text, /промокод WEB10/)
  assert.match(mail.text, /не дошли до Битрикс24/)
})
