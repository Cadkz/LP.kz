import type { Payload, Where } from 'payload'
import {
  type AccessState,
  accessLastDay,
  bestAccess,
  type GroupPhase,
  groupPhase,
  type LessonSlot,
  lessonOver,
  lessonSlot,
  memberAccess,
  normalizeEmail,
  safeLink,
  seesCourse,
} from '@/domain/cabinet.mjs'
import { astanaToday, dayText, periodText, timeText } from '@/domain/courseSchedule.mjs'
import { shortCourseTitle } from '@/domain/courseTitle.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { videoEmbed } from '@/domain/video.mjs'
import type {
  Course,
  GroupMember,
  Launch,
  Order,
  StudyGroup,
  Trainer,
} from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { programPath } from '../sales/program'
import { exampleCourses } from './example'
import type { Subject } from './viewer'

const options = { overrideAccess: true, depth: 0 } as const

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Группа для показа: всё, что ученик может увидеть, уже словами. Ссылки — только открытые ему. */
export type GroupFacts = {
  id: number
  title: string
  /** Адрес программы PDF; null — программы на сайте нет. */
  program: string | null
  start: string
  end: string
  time: string | null
  offline: boolean
  /** Общая ссылка на занятие из запуска. */
  zoom: string | null
  cancelled: boolean
  trainer: { title: string; slug: string | null } | null
  lessons: {
    date: string | null
    title: string | null
    zoom: string | null
    recording: string | null
  }[]
}

export type LessonView = {
  n: number
  title: string | null
  /** «понедельник, 11 января» */
  day: string | null
  /** «19:00–20:30» — по Астане, пояс назван один раз вверху страницы курса. */
  time: string | null
  slot: LessonSlot
  /** Ссылка Zoom или записи — только когда она открыта ученику. */
  href: string | null
  embed: string | null
  next: boolean
}

export type CourseView = {
  id: number
  title: string
  phase: GroupPhase
  access: AccessState
  period: string
  time: string | null
  offline: boolean
  trainer: GroupFacts['trainer']
  program: string | null
  /** «до 26 января 2028» — сколько ещё открыты уроки. */
  until: string | null
  /** Записи закрыты, а платил другой человек: про доплату слушателю не пишем. */
  paysOther: boolean
  /** Адрес скачивания сертификата; null — ещё не загрузили. */
  certificate: string | null
  lessons: LessonView[]
  next: LessonView | null
}

const WEEKDAYS = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота']

const dayName = (day: string, today: string) =>
  `${WEEKDAYS[new Date(`${day}T12:00:00.000Z`).getUTCDay()]}, ${dayText(day, today)}`

/**
 * Курс глазами ученика. Чего нельзя — в ответ не попадает вовсе: закрытая запись остаётся без
 * ссылки, после конца срока уроков нет совсем.
 */
export function courseView(
  group: GroupFacts,
  access: AccessState,
  until: string | null,
  now: number,
  extra: Partial<Pick<CourseView, 'paysOther' | 'certificate'>> = {},
): CourseView {
  const today = astanaToday(new Date(now))
  const open = access === 'ok' || access === 'booked'
  const time = group.time ? timeText(group.time) : null
  const nextIndex = group.lessons.findIndex(
    (lesson) => lesson.date && !lessonOver({ date: lesson.date, time: group.time }, now),
  )
  const lessons = (open ? group.lessons : []).map((lesson, i): LessonView => {
    const zoom = safeLink(lesson.zoom) ?? group.zoom
    const recording = safeLink(lesson.recording)
    const slot = lessonSlot(
      {
        date: lesson.date,
        time: group.time,
        zoom: Boolean(zoom),
        recording: Boolean(recording),
        offline: group.offline,
      },
      access,
      now,
    )
    return {
      n: i + 1,
      title: lesson.title?.trim() || null,
      day: lesson.date ? dayName(lesson.date, today) : null,
      time: group.time,
      slot,
      href: slot === 'zoom' ? zoom : slot === 'recording' ? recording : null,
      embed: slot === 'recording' ? (videoEmbed(recording)?.embed ?? null) : null,
      next: i === nextIndex && !group.cancelled,
    }
  })
  return {
    id: group.id,
    title: group.title,
    phase: groupPhase(group, today),
    access,
    period: periodText(group as never, today),
    time,
    offline: group.offline,
    trainer: group.trainer,
    program: group.program,
    until: until && open ? dayText(until, today) : null,
    paysOther: extra.paysOther === true,
    certificate: extra.certificate ?? null,
    lessons,
    next: lessons.find((lesson) => lesson.next) ?? null,
  }
}

function groupFacts(
  group: StudyGroup,
  launch: Launch | undefined,
  course: Course | undefined,
  trainer: Trainer | undefined,
): GroupFacts {
  const lessons = (group.lessons ?? []).map((lesson) => ({
    date: dateToDay(lesson.date) || null,
    title: lesson.title ?? null,
    zoom: lesson.zoom ?? null,
    recording: lesson.recording ?? null,
  }))
  const days = lessons.flatMap((lesson) => (lesson.date ? [lesson.date] : [])).sort()
  const start = dateToDay(launch?.start) || days[0] || dateToDay(group.createdAt)
  const end = dateToDay(launch?.end) || days.at(-1) || start
  const open = course?.status === 'published' && Boolean(course.slug && course.description)
  return {
    id: group.id,
    title: course
      ? shortCourseTitle(course.title, course.shortTitle)
      : (launch?.titleInSheet ?? group.label ?? 'Курс'),
    program: open && course?.slug ? programPath(course.slug) : null,
    start,
    end: end < start ? start : end,
    time: launch?.time?.trim() || null,
    offline: launch?.format === 'offline',
    zoom: safeLink(launch?.lessonLink),
    cancelled: launch?.status === 'cancelled',
    trainer: trainer
      ? {
          title: trainer.title,
          slug: trainer.status === 'published' ? (trainer.slug ?? null) : null,
        }
      : launch?.teacherName
        ? { title: launch.teacherName, slug: null }
        : null,
    lessons,
  }
}

/** Записи по номерам; пусто — без запроса. */
async function byIds<T extends { id: number }>(
  ids: (number | null)[],
  load: (where: Where) => Promise<{ docs: T[] }>,
) {
  const unique = [...new Set(ids.filter((id): id is number => id !== null))]
  if (!unique.length) return new Map<number, T>()
  const { docs } = await load({ id: { in: unique } })
  return new Map(docs.map((doc) => [doc.id, doc]))
}

/** Группы со всем, что про них нужно: запуск, курс, тренер. */
export async function loadGroups(payload: Payload, ids: (number | null)[]) {
  const all = { pagination: false, ...options } as const
  const groups = await byIds(ids, (where) =>
    payload.find({ collection: 'study-groups', where, ...all }),
  )
  const launches = await byIds(
    [...groups.values()].map((group) => relId(group.launch)),
    (where) => payload.find({ collection: 'launches', where, ...all }),
  )
  const list = [...launches.values()]
  const [courses, trainers] = await Promise.all([
    byIds(
      list.map((launch) => relId(launch.course)),
      (where) => payload.find({ collection: 'courses', where, ...all }),
    ),
    byIds(
      list.map((launch) => relId(launch.trainer)),
      (where) => payload.find({ collection: 'trainers', where, ...all }),
    ),
  ])
  return new Map(
    [...groups.values()].map((group) => {
      const launch = launches.get(relId(group.launch) ?? 0)
      const course = courses.get(relId(launch?.course) ?? 0)
      const trainer = trainers.get(relId(launch?.trainer) ?? 0)
      return [group.id, groupFacts(group, launch, course, trainer)]
    }),
  )
}

/** Доступ записи ученика: заказ чужого режима сайта (тестовый на рабочем) доступа не даёт. */
export function accessOf(
  member: GroupMember,
  group: GroupFacts,
  orders: Map<number, Order>,
  today: string,
) {
  const order = orders.get(relId(member.order) ?? 0)
  const until = accessLastDay(dateToDay(member.accessUntil) || null, group.end)
  return {
    until,
    access: memberAccess(
      {
        source: member.source,
        blocked: member.blocked === true,
        until,
        order: order && order.mode === siteMode() ? order : null,
      },
      today,
    ),
  }
}

export const memberOrders = (payload: Payload, members: GroupMember[]) =>
  byIds(
    members.map((member) => relId(member.order)),
    (where) => payload.find({ collection: 'orders', where, pagination: false, ...options }),
  )

/** Сертификат ученика: адрес кабинета, а не хранилища — доступ проверяется при каждом скачивании. */
const certificatePath = (memberId: number) => `/api/cabinet/certificate?id=${memberId}`

/** Записи ученика в группах — только его: по почте входа. */
async function subjectMembers(payload: Payload, subject: Exclude<Subject, { kind: 'example' }>) {
  const { docs } = await payload.find({
    collection: 'group-members',
    where:
      subject.kind === 'email'
        ? { email: { equals: subject.email } }
        : { id: { equals: subject.id } },
    pagination: false,
    ...options,
  })
  return docs
}

/**
 * Курсы ученика. Чужой номер группы в адресе ничего не даёт: страница курса ищет его в этом же
 * списке, а список собран по почте входа.
 */
export async function loadCourses(
  payload: Payload,
  subject: Subject,
  now = Date.now(),
): Promise<CourseView[]> {
  if (subject.kind === 'example')
    return exampleCourses(now).map(({ group, access, until, certificate }) =>
      courseView(group, access, until, now, { certificate }),
    )
  const today = astanaToday(new Date(now))
  const members = await subjectMembers(payload, subject)
  const [groups, orders] = await Promise.all([
    loadGroups(
      payload,
      members.map((member) => relId(member.group)),
    ),
    memberOrders(payload, members),
  ])
  return [...groups.values()]
    .flatMap((group) => {
      const own = members
        .filter((member) => relId(member.group) === group.id)
        .map((member) => ({ ...accessOf(member, group, orders, today), member }))
      const best = bestAccess(own)
      if (!best || !seesCourse(best.access)) return []
      const order = orders.get(relId(best.member.order) ?? 0)
      const paysOther = Boolean(order) && normalizeEmail(order?.buyer.email) !== best.member.email
      const diploma = own.find((item) => seesCourse(item.access) && item.member.certificate)
      const view = courseView(group, best.access, best.until, now, {
        paysOther,
        certificate: diploma ? certificatePath(diploma.member.id) : null,
      })
      return [{ start: group.start, view }]
    })
    .sort((a, b) => a.start.localeCompare(b.start))
    .map(({ view }) => view)
}

/**
 * Сертификат для скачивания: запись — среди записей самого ученика, заказ не отменён, доступ не
 * закрыт сотрудником. Срок доступа к урокам сертификату не мешает. Нет чего-то одного — null, без
 * объяснений: по ответу нельзя понять, есть ли такой номер.
 */
export async function findCertificate(payload: Payload, subject: Subject, memberId: number) {
  if (subject.kind === 'example') return null
  const member = (await subjectMembers(payload, subject)).find((item) => item.id === memberId)
  const fileId = relId(member?.certificate)
  if (!member || !fileId) return null
  const groupId = relId(member.group) ?? 0
  const [groups, orders] = await Promise.all([
    loadGroups(payload, [groupId]),
    memberOrders(payload, [member]),
  ])
  const group = groups.get(groupId)
  if (!group || !seesCourse(accessOf(member, group, orders, astanaToday()).access)) return null
  const file = await payload.findByID({
    collection: 'certificates',
    id: fileId,
    disableErrors: true,
    ...options,
  })
  return file?.filename ? { file, course: group.title } : null
}
