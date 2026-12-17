import { randomInt } from 'node:crypto'
import {
  commitTransaction,
  createLocalReq,
  initTransaction,
  killTransaction,
  type Payload,
} from 'payload'
import { handoffDetails } from '@/domain/assistant.mjs'
import {
  CONSENT_TEXT,
  CONSENT_VERSION,
  type CourseRequest,
  makeRequestNumber,
  toCrmLead,
} from '@/domain/courseRequest.mjs'
import { astanaToday, periodText } from '@/domain/courseSchedule.mjs'
import { dateToDay, saleState } from '@/domain/launchSync.mjs'
import type { Course, Launch } from '../../payload-types'
import {
  findConversation,
  type StoredConversation,
  saveConversation,
} from './assistant/conversation'
import { notifyRequest } from './telegram/notify'

const options = { overrideAccess: true, depth: 0 } as const

/** Больше стольких заявок с одного телефона за час — отказ (как на cad.kz). */
export const HOURLY_PHONE_LIMIT = 5

/** Подпись кнопки для менеджера: откуда пришла заявка. */
export const BUTTON_LABELS: Record<CourseRequest['kind'], string> = {
  signup: 'Записаться',
  reserve: 'Записаться в резерв',
  corporate: 'Корпоративный запуск',
  question: 'Задать вопрос',
  program: 'Скачать программу курса',
}

const FORMAT_TEXT = { online: 'онлайн в Zoom', offline: 'очно в учебном центре' } as const

/** Заявка из чата с Лайни — так её видит менеджер в поле «Кнопка» и в лиде. */
const CHAT_BUTTON = 'Чат с Лайни: передать менеджеру'

/**
 * Разговор с Лайни передан менеджеру: в журнале «Диалоги Лайни» видно, с какой заявкой, а Лайни
 * знает, что вопрос уже у менеджера. Не вышло — не страшно, заявка уже сохранена.
 */
async function markHandedOff(
  payload: Payload,
  key: string,
  conversation: StoredConversation,
  number: string,
) {
  try {
    await saveConversation(
      payload,
      key,
      conversation,
      { ...conversation.snapshot, requestNumber: number },
      'handed-off',
    )
  } catch (error) {
    console.error(
      'Не удалось отметить разговор переданным',
      error instanceof Error ? error.name : '',
    )
  }
}

/** Тестовая копия или рабочий сайт — пометка у заявки в админке. */
export const siteMode = () => (process.env.APP_MODE === 'demo' ? 'demo' : 'live')

/** «1–14 декабря 2027, онлайн в Zoom» — запуск так, как его видел человек. */
export function launchText(launch: Launch, today = astanaToday()) {
  const start = dateToDay(launch.start)
  const end = dateToDay(launch.end) || start
  const format = FORMAT_TEXT[launch.format === 'offline' ? 'offline' : 'online']
  return { period: periodText({ start, end } as never, today), format }
}

async function findCourse(payload: Payload, slug: string | null) {
  if (!slug) return null
  const { docs } = await payload.find({
    collection: 'courses',
    where: { and: [{ slug: { equals: slug } }, { status: { equals: 'published' } }] },
    limit: 1,
    ...options,
  })
  return docs[0] ?? null
}

/** Запуск этого курса, который ещё показывается на сайте; иначе null (запуск отменили, прошёл). */
async function findLaunch(payload: Payload, course: Course | null, id: number | null) {
  if (!course || id === null) return null
  const launch = await payload.findByID({
    collection: 'launches',
    id,
    disableErrors: true,
    ...options,
  })
  if (!launch) return null
  const courseId = typeof launch.course === 'object' ? launch.course?.id : launch.course
  if (courseId !== course.id) return null
  const state = saleState(launch, astanaToday())
  return state === 'sale' || state === 'reserve' ? launch : null
}

/** Заявка не из обычной формы (личный кабинет): подпись для менеджера и согласие, которое видел человек. */
export type RequestSource = { button: string; consent: { version: string; text: string } }

export type SavedRequest = {
  number: string
  repeated: boolean
  idempotencyKey: string
  subscribed: boolean
}

/**
 * Сохраняет заявку, запись очереди Битрикс24 и (у резерва) подписку на открытие записи одной
 * транзакцией. Повтор с тем же ключом не создаёт вторую заявку. Больше HOURLY_PHONE_LIMIT заявок
 * с одного телефона за час — отказ. Курс, запуск, даты и цену берём из базы, не из браузера.
 */
export async function saveCourseRequest(
  payload: Payload,
  request: CourseRequest,
  clientHash: string,
  from?: RequestSource,
): Promise<SavedRequest | 'rate_limited' | 'no_course'> {
  const existing = await payload.find({
    collection: 'course-requests',
    where: { idempotencyKey: { equals: request.idempotencyKey } },
    limit: 1,
    ...options,
  })
  if (existing.docs[0])
    return {
      number: existing.docs[0].number,
      repeated: true,
      idempotencyKey: request.idempotencyKey,
      subscribed: false,
    }
  const recent = await payload.count({
    collection: 'course-requests',
    where: {
      and: [
        { contactPhone: { equals: request.phone } },
        { createdAt: { greater_than: new Date(Date.now() - 3_600_000).toISOString() } },
      ],
    },
    overrideAccess: true,
  })
  if (recent.totalDocs >= HOURLY_PHONE_LIMIT) return 'rate_limited'

  const course = await findCourse(payload, request.course)
  if (!course && request.kind !== 'question' && request.kind !== 'corporate') return 'no_course'
  const launch = await findLaunch(payload, course, request.launch)
  const shown = launch ? launchText(launch) : null
  const launchInfo =
    launch && shown
      ? {
          id: launch.id,
          code: launch.code ?? null,
          period: shown.period,
          format: shown.format,
          price: launch.price ?? null,
        }
      : null
  // Резерв с почтой — подписка на письмо об открытии записи. Уже ждёт тот же курс с той же
  // почтой — вторую не заводим, письмо придёт одно.
  let subscribe = false
  if (request.kind === 'reserve' && course && request.email) {
    const waiting = await payload.count({
      collection: 'course-subscriptions',
      where: {
        and: [
          { course: { equals: course.id } },
          { email: { equals: request.email } },
          { status: { equals: 'waiting' } },
        ],
      },
      overrideAccess: true,
    })
    subscribe = waiting.totalDocs === 0
  }
  // Из чата с Лайни: что она собрала для менеджера и переписка — с сервера, не из браузера.
  const conversation = request.conversationId
    ? await findConversation(payload, request.conversationId)
    : null
  const details = conversation?.snapshot.handoff
    ? handoffDetails(conversation.snapshot.handoff)
    : []
  const chat = conversation
    ? {
        summary: details,
        messages: conversation.snapshot.messages.map(({ role, content }) => ({ role, content })),
      }
    : undefined
  const now = new Date()
  const number = makeRequestNumber(now, randomInt)
  const button = from?.button ?? (chat ? CHAT_BUTTON : BUTTON_LABELS[request.kind])
  const consent = from?.consent ?? { version: CONSENT_VERSION, text: CONSENT_TEXT }
  const lead = toCrmLead({
    number,
    request,
    courseTitle: course?.title ?? null,
    launch: launchInfo,
    consentAt: now.toISOString(),
    button,
    subscribed: request.kind === 'reserve' && Boolean(request.email),
    chat,
  })
  // В админке у заявки одно поле комментария: собранное Лайни — строками после слов клиента.
  const comment = [
    request.comment,
    details.length
      ? `Собрала Лайни в чате:\n${details.map((d) => `${d.title}: ${d.value}`).join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  const req = await createLocalReq({}, payload)
  const owner = await initTransaction(req)
  try {
    const created = await payload.create({
      collection: 'course-requests',
      data: {
        number,
        kind: request.kind,
        mode: siteMode(),
        course: course?.id,
        launch: launch?.id,
        courseTitle: course?.title,
        launchText: shown
          ? [launch?.code, shown.period, shown.format].filter(Boolean).join(', ')
          : undefined,
        seats: request.seats ?? undefined,
        contactName: request.name,
        contactPhone: request.phone,
        contactEmail: request.email || undefined,
        company: request.company || undefined,
        comment: comment || undefined,
        button,
        page: request.page ?? undefined,
        consent: {
          accepted: true,
          at: now.toISOString(),
          ...consent,
        },
        idempotencyKey: request.idempotencyKey,
        clientHash: clientHash || undefined,
      },
      req,
      ...options,
    })
    await payload.create({
      collection: 'crm-deliveries',
      data: {
        idempotencyKey: request.idempotencyKey,
        request: created.id,
        state: 'pending',
        attempts: 0,
        snapshot: structuredClone(lead),
      },
      req,
      ...options,
    })
    if (subscribe && course)
      await payload.create({
        collection: 'course-subscriptions',
        data: {
          status: 'waiting',
          course: course.id,
          launch: launch?.id,
          request: created.id,
          email: request.email,
          name: request.name,
          phone: request.phone,
        },
        req,
        ...options,
      })
    if (owner) await commitTransaction(req)
    if (conversation && request.conversationId)
      await markHandedOff(payload, request.conversationId, conversation, number)
    await notifyRequest(payload, created, Boolean(chat))
    return {
      number,
      repeated: false,
      idempotencyKey: request.idempotencyKey,
      subscribed: request.kind === 'reserve' && Boolean(request.email),
    }
  } catch (error) {
    if (owner) await killTransaction(req)
    throw error
  }
}
