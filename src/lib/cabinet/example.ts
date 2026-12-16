import type { AccessState } from '@/domain/cabinet.mjs'
import { yearLater } from '@/domain/cabinet.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { addDays, weekday } from '@/domain/lessonDays.mjs'
import type { GroupFacts } from './data'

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
): { group: GroupFacts; access: AccessState; until: string | null }[] {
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
  })
  const past = group(3, 'Основы сметного дела', workdays(addDays(today, -60), 5), { recorded: 5 })
  const old = group(4, 'Civil 3D. Генплан', workdays(addDays(today, -500), 10), { recorded: 10 })
  return [
    { group: old, access: 'expired', until: yearLater(old.end) },
    { group: past, access: 'ok', until: yearLater(past.end) },
    { group: running, access: 'ok', until: yearLater(running.end) },
    { group: booked, access: 'booked', until: yearLater(booked.end) },
    { group: soon, access: 'booked', until: yearLater(soon.end) },
  ]
}
