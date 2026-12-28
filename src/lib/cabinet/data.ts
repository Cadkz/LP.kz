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
import { lastPayDay } from '@/domain/invoiceTime.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { namelessSeat, personKey } from '@/domain/student.mjs'
import { videoEmbed } from '@/domain/video.mjs'
import type {
  Course,
  GroupMember,
  Launch,
  Order,
  Student,
  StudyGroup,
  Trainer,
} from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { dueByCard, halykConfig, payPath } from '../halyk'
import { ordersUntil } from '../sales/lessons'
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
  /** Дни уроков сотрудник ещё не подтвердил: точными их не показываем (№ 36). */
  daysUnsure?: boolean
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
  /** ГГГГ-ММ-ДД — для листка календаря «Ближайшее занятие». */
  date: string | null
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

/**
 * Анкета слушателя на странице курса: откроется в последний день курса, открыта или уже
 * отправлена (тогда — ФИО, на которое выпишут сертификат).
 */
export type SurveyView = {
  member: number
  state: 'soon' | 'open' | 'done'
  /** «25 декабря» — с этого дня анкету можно заполнить. */
  opensOn: string
  /** ФИО из отправленной анкеты. */
  name: string | null
  /** Что подставить в анкету: ФИО и телефон из записи на курс. */
  prefill: { name: string; phone: string }
}

export type CourseView = {
  /** Часть адреса страницы: номер группы; на одной почте несколько слушателей — ещё и номер записи. */
  id: string
  title: string
  /** На этой почте в группе записаны разные люди — чей это курс. */
  person: string | null
  /** Анкета слушателя (по ней выписывают сертификат); null — анкеты у этого курса нет. */
  survey: SurveyView | null
  phase: GroupPhase
  access: AccessState
  period: string
  /** ГГГГ-ММ-ДД первого дня — листок календаря в «Моих курсах». */
  start: string
  time: string | null
  offline: boolean
  trainer: GroupFacts['trainer']
  /** Дни уроков ещё не подтвердили: точно известен только старт. */
  daysUnsure: boolean
  /** Занятий всего и уже прошло — полоска «4 из 10». После конца доступа уроков нет, счёт остаётся. */
  total: number
  passed: number
  program: string | null
  /** «до 26 января 2028» — сколько ещё открыты уроки. */
  until: string | null
  /** Записи закрыты, а платил другой человек: про доплату слушателю не пишем. */
  paysOther: boolean
  /** Бронь: сколько осталось оплатить по заказу; null — платить нечего или платит другой. */
  left: number | null
  /** До какого дня доплатить: «10 января 2027»; у курсов заказа разные старты — null. */
  leftUntil: string | null
  /** Страница оплаты остатка; картой его не оплатить или смотрит сотрудник — «Мои заказы». */
  payHref: string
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
  extra: Partial<
    Pick<
      CourseView,
      'id' | 'person' | 'paysOther' | 'left' | 'leftUntil' | 'payHref' | 'certificate'
    > & {
      /** Ученик в группе и его отправленная анкета (ФИО); undefined — анкеты нет. */
      survey: { member: number; done: string | null; prefill: SurveyView['prefill'] }
    }
  > = {},
): CourseView {
  const today = astanaToday(new Date(now))
  const open = access === 'ok' || access === 'booked'
  const time = group.time ? timeText(group.time) : null
  // Дни не подтверждены — верим только старту из расписания, у остальных уроков дня не показываем. После
  // курса занятия прошли, в какие бы дни они ни были.
  const unsure = group.daysUnsure === true
  const ended = today > group.end
  const plan = group.lessons.map((lesson, i) => {
    const date = unsure && i === 0 ? group.start : unsure && !ended ? null : lesson.date
    return { ...lesson, date, shown: unsure && i > 0 ? null : date }
  })
  const nextIndex = plan.findIndex(
    (lesson) => lesson.date && !lessonOver({ date: lesson.date, time: group.time }, now),
  )
  const lessons = (open ? plan : []).map((lesson, i): LessonView => {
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
      date: lesson.shown,
      day: lesson.shown ? dayName(lesson.shown, today) : null,
      time: group.time,
      slot,
      href: slot === 'zoom' ? zoom : slot === 'recording' ? recording : null,
      embed: slot === 'recording' ? (videoEmbed(recording)?.embed ?? null) : null,
      next: i === nextIndex && !group.cancelled,
    }
  })
  return {
    id: extra.id ?? String(group.id),
    title: group.title,
    person: extra.person ?? null,
    survey:
      extra.survey && open && !group.cancelled
        ? {
            member: extra.survey.member,
            state: extra.survey.done ? 'done' : today >= group.end ? 'open' : 'soon',
            opensOn: dayText(group.end, today),
            name: extra.survey.done,
            prefill: extra.survey.prefill,
          }
        : null,
    phase: groupPhase(group, today),
    access,
    period: periodText(group as never, today),
    start: group.start,
    time,
    offline: group.offline,
    trainer: group.trainer,
    total: group.lessons.length,
    daysUnsure: unsure && !ended,
    passed: plan.filter(
      (lesson) => lesson.date && lessonOver({ date: lesson.date, time: group.time }, now),
    ).length,
    program: group.program,
    until: until && access === 'ok' ? dayText(until, today) : null,
    paysOther: extra.paysOther === true,
    // Группу отменили — доплачивать за неё не просим.
    left: access === 'booked' && !extra.paysOther && !group.cancelled ? (extra.left ?? null) : null,
    leftUntil: extra.leftUntil ?? null,
    payHref: extra.payHref ?? '/cabinet/orders',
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
    daysUnsure: group.checkDates === true,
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

/** От этого курса отказались, деньги вернули: для этого места заказ — как возвращённый целиком (№ 43). */
function memberOrder(member: GroupMember, order: Order | undefined) {
  const row = member.seatKey?.split(':')[1]
  const refused = row && order?.items?.some((item) => item.id === row && item.refusedAt)
  return refused && order
    ? { ...order, received: 0, leftToPay: 0, moneyState: 'refunded' as const }
    : order
}

/** Доступ записи ученика: заказ чужого режима сайта (тестовый на рабочем) доступа не даёт. */
export function accessOf(
  member: GroupMember,
  group: GroupFacts,
  orders: Map<number, Order>,
  today: string,
) {
  const order = memberOrder(member, orders.get(relId(member.order) ?? 0))
  const until = accessLastDay(dateToDay(member.accessUntil) || null, group.end)
  return {
    until,
    access: memberAccess(
      {
        source: member.source,
        blocked: member.blocked === true,
        until,
        end: group.end,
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

/** Записи ученика в группах — только его: по его почтам. */
async function subjectMembers(payload: Payload, subject: Exclude<Subject, { kind: 'example' }>) {
  const { docs } = await payload.find({
    collection: 'group-members',
    where:
      subject.kind === 'email' ? { email: { in: subject.emails } } : { id: { equals: subject.id } },
    pagination: false,
    ...options,
  })
  return docs
}

/** «Оплатить остаток» — сразу на страницу оплаты заказа (аудит 28.12.2026, № 34); картой нельзя — undefined. */
const restPath = (order: Order) =>
  order.invoiceToken && halykConfig() && dueByCard(order) > 0
    ? payPath(order.number, order.invoiceToken)
    : undefined

/**
 * Курсы ученика. Чужой номер группы в адресе ничего не даёт: страница курса ищет его в этом же
 * списке, а список собран по его почтам.
 */
export async function loadCourses(
  payload: Payload,
  subject: Subject,
  { now = Date.now(), preview = false }: { now?: number; preview?: boolean } = {},
): Promise<CourseView[]> {
  if (subject.kind === 'example')
    return subject.empty
      ? []
      : exampleCourses(now).map(({ group, access, until, certificate }) =>
          courseView(group, access, until, now, {
            certificate,
            left: 245_281,
            leftUntil: lastPayDay(group.start, astanaToday(new Date(now))),
            survey: {
              member: 0,
              done: null,
              prefill: { name: 'Иванова Айгуль Сериковна', phone: '+77011234567' },
            },
          }),
        )
  const today = astanaToday(new Date(now))
  const members = await subjectMembers(payload, subject)
  const [groups, orders, surveys] = await Promise.all([
    loadGroups(
      payload,
      members.map((member) => relId(member.group)),
    ),
    memberOrders(payload, members),
    surveyNames(
      payload,
      members.map((member) => member.id),
    ),
  ])
  const until = await ordersUntil(payload, orders.values())
  return [...groups.values()]
    .flatMap((group) => {
      const own = members
        .filter((member) => relId(member.group) === group.id)
        .map((member) => ({ ...accessOf(member, group, orders, today), member }))
      // Организация вписала всем сотрудникам одну почту — у каждого свой курс и свой сертификат.
      const people = Map.groupBy(own, (item) => personKey(item.member.name))
      return [...people.values()].flatMap((records) => {
        const best = bestAccess(records)
        if (!best || !seesCourse(best.access)) return []
        const { member } = best
        const order = orders.get(relId(member.order) ?? 0)
        const payer = normalizeEmail(order?.buyer.email)
        const mine = subject.kind === 'email' ? subject.emails : [member.email]
        const diploma = records.find((item) => seesCourse(item.access) && item.member.certificate)
        // Деньги вернули: курс остаётся в кабинете, только если сертификат уже выдан.
        if (best.access === 'refunded' && !diploma) return []
        const view = courseView(group, best.access, best.until, now, {
          id: people.size > 1 ? `${group.id}-${member.id}` : String(group.id),
          person: people.size > 1 ? member.name : null,
          survey: {
            member: member.id,
            done: surveys.get(member.id) ?? null,
            prefill: {
              name: member.certificateName || (namelessSeat(member.name) ? '' : member.name),
              phone: member.phone ?? '',
            },
          },
          paysOther: Boolean(order) && !mine.includes(payer),
          left: order?.leftToPay ?? null,
          leftUntil: (order && until.get(order.id)) ?? null,
          payHref: order && !preview ? restPath(order) : undefined,
          certificate: diploma ? certificatePath(diploma.member.id) : null,
        })
        return [{ start: group.start, view }]
      })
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

/** Курс и сертификат до нового сайта: их вписал сотрудник (students → «Прежнее обучение»). */
export type DiplomaView = { key: string; title: string; note: string | null; href: string | null }

/** Раздел «Сертификаты»: с курсов сайта и прежние. Без файла показываем только прежние курсы. */
export function diplomas(courses: CourseView[], student: Student | null): DiplomaView[] {
  return [
    ...courses
      .filter((course) => course.certificate)
      .map((course) => ({
        key: course.id,
        title: course.title,
        note: [course.person, course.period].filter(Boolean).join(' · '),
        href: course.certificate,
      })),
    ...(student?.pastCourses ?? []).map((past) => ({
      key: `past-${past.id}`,
      title: past.title,
      note: past.when ?? null,
      href: past.certificate
        ? `/api/cabinet/certificate?past=${encodeURIComponent(past.id ?? '')}`
        : null,
    })),
  ]
}

/** Файл сертификата за прежнее обучение — только из записи самого ученика. */
export async function findPastCertificate(payload: Payload, student: Student | null, row: string) {
  const past = student?.pastCourses?.find((item) => item.id === row)
  const id = relId(past?.certificate)
  if (!past || !id) return null
  const file = await payload.findByID({
    collection: 'certificates',
    id,
    disableErrors: true,
    ...options,
  })
  return file?.filename ? { file, course: past.title } : null
}

/** ФИО из отправленных анкет по ученикам групп. */
async function surveyNames(payload: Payload, members: number[]) {
  if (!members.length) return new Map<number, string>()
  const { docs } = await payload.find({
    collection: 'course-surveys',
    where: { member: { in: members } },
    pagination: false,
    select: { member: true, name: true },
    ...options,
  })
  return new Map(docs.map((doc) => [relId(doc.member) ?? 0, doc.name ?? '']))
}
