import type { AccessState } from '@/domain/cabinet.mjs'
import { yearLater } from '@/domain/cabinet.mjs'
import { bonusLastDay, CLIENT_STATES } from '@/domain/cabinetOrders.mjs'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { addDays, weekday } from '@/domain/lessonDays.mjs'
import type { GroupFacts } from './data'
import type { OrderView } from './orders'

/**
 * Пример кабинета для сотрудников («Посмотреть пример»): выдуманные курсы вокруг сегодняшнего дня.
 * В базе ничего не создаётся — видно все состояния, даже пока настоящих учеников нет.
 */

/** Будни от дня `from` вперёд. */
function workdays(from: string, count: number) {
  const days: string[] = []
  for (let day = from; days.length < count; day = addDays(day, 1))
    if (weekday(day) < 6) days.push(day)
  return days
}

const ZOOM = 'https://zoom.us/'
/** Образец сертификата со страницы курса. */
const SAMPLE = '/images/certificates/lp-certificate-sample.webp'
const VIDEO = 'https://www.youtube.com/'

function group(
  id: number,
  title: string,
  days: string[],
  extra: Partial<GroupFacts> & { topics?: string[]; recorded?: number } = {},
): GroupFacts {
  const { topics = [], recorded = 0, ...rest } = extra
  return {
    id,
    title,
    program: null,
    start: days[0] ?? '',
    end: days.at(-1) ?? '',
    time: '19:00–20:30',
    offline: false,
    zoom: ZOOM,
    cancelled: false,
    trainer: { title: 'Имя тренера', slug: null },
    lessons: days.map((date, i) => ({
      date,
      title: topics[i] ?? null,
      zoom: null,
      recording: i < recorded ? VIDEO : null,
    })),
    ...rest,
  }
}

export function exampleCourses(
  now: number,
): { group: GroupFacts; access: AccessState; until: string | null; certificate: string | null }[] {
  const today = astanaToday(new Date(now))
  const running = group(1, 'AutoCAD. Основы работы', workdays(addDays(today, -6), 10), {
    topics: [
      'Интерфейс и настройка программы',
      'Простые чертежи: отрезки, привязки, слои',
      'Редактирование объектов',
      'Размеры и тексты',
    ],
    recorded: 3,
  })
  const booked = group(5, 'Расчёты в LIRA-FEM', workdays(addDays(today, -4), 8), { recorded: 2 })
  const soon = group(2, 'Revit для архитектора', workdays(addDays(today, 20), 12), {
    time: '10:00–13:00',
    offline: true,
    zoom: null,
    daysUnsure: true,
  })
  const past = group(3, 'Основы сметного дела', workdays(addDays(today, -60), 5), { recorded: 5 })
  const old = group(4, 'Civil 3D. Генплан', workdays(addDays(today, -500), 10), { recorded: 10 })
  return [
    { group: old, access: 'expired', until: yearLater(old.end), certificate: SAMPLE },
    { group: past, access: 'ok', until: yearLater(past.end), certificate: SAMPLE },
    { group: running, access: 'ok', until: yearLater(running.end), certificate: null },
    { group: booked, access: 'booked', until: yearLater(booked.end), certificate: null },
    { group: soon, access: 'booked', until: yearLater(soon.end), certificate: null },
  ]
}

/** Бонусы для примера — за единственный полностью оплаченный заказ. */
export function exampleBonus(now: number) {
  const paid = exampleOrders(now).find((order) => order.bonus)
  return { balance: paid?.bonus?.amount ?? 0, until: paid?.bonus?.until ?? null }
}

/** Заказы для примера: бронь с остатком, полностью оплаченный с бонусами, ждёт оплаты картой. */
export function exampleOrders(now: number): OrderView[] {
  const today = astanaToday(new Date(now))
  const day = (by: number) => dayText(addDays(today, by), today)
  const base = { hint: null, invoice: null, card: null, bonus: null, change: true }
  return [
    {
      ...base,
      id: 1,
      number: 'LP-ПРИМЕР-1',
      date: day(-1),
      state: 'card',
      stateLabel: CLIENT_STATES.card,
      courses: [{ title: 'SolidWorks', when: day(30), people: 1 }],
      total: 200_970,
      received: 0,
      left: 200_970,
      card: { amount: 20_000, href: null },
    },
    {
      ...base,
      id: 2,
      number: 'LP-ПРИМЕР-2',
      date: day(-5),
      state: 'partial',
      stateLabel: CLIENT_STATES.partial,
      courses: [{ title: 'Revit для архитектора', when: day(20), people: 1 }],
      total: 265_281,
      received: 20_000,
      left: 245_281,
      hint: `Остаток нужно оплатить не позже ${day(19)}: картой здесь или через менеджера.`,
      card: { amount: 245_281, href: null },
    },
    {
      ...base,
      id: 3,
      number: 'LP-ПРИМЕР-3',
      date: day(-12),
      state: 'paid',
      stateLabel: CLIENT_STATES.paid,
      courses: [{ title: 'AutoCAD. Основы работы', when: day(-6), people: 1 }],
      total: 113_883,
      received: 113_883,
      left: 0,
      bonus: { amount: 15_283, until: dayText(bonusLastDay(addDays(today, -12)), today) },
    },
  ]
}
