import type { Payload, PayloadRequest, Where } from 'payload'
import { toContacts } from '@/domain/contacts.mjs'
import { MAX_TRIES, openedLaunch, openingMail, pendingSteps } from '@/domain/courseOpening.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { dayToDate } from '@/domain/launchSync.mjs'
import type { CourseSubscription } from '../../payload-types'
import { launchText } from './courseRequest'
import { bitrix24Client } from './crm/gateway'
import { mailConfigured, sendMail } from './mail'
import { siteUrl } from './seo'

const base = { overrideAccess: true, depth: 0 } as const
/** Настройки запросов: с req — внутри транзакции сохранения запуска (хук), иначе отдельно. */
type Opts = typeof base & { req?: PayloadRequest }
const idOf = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

export type OpeningReport = { opened: number; mailed: number; tasks: number; errors: string[] }

/**
 * Подписки «ждёт открытия записи», у курса которых появился запуск с открытой записью: отмечаем
 * открывшийся запуск и что ещё сделать — письмо (если почта сайта настроена) и дело менеджеру
 * (если подключён Битрикс24).
 */
async function markOpened(
  payload: Payload,
  courseId: number | null,
  report: OpeningReport,
  options: Opts,
) {
  const where: Where[] = [{ status: { equals: 'waiting' } }]
  if (courseId !== null) where.push({ course: { equals: courseId } })
  const { docs } = await payload.find({
    collection: 'course-subscriptions',
    where: { and: where },
    pagination: false,
    ...options,
  })
  const courses = [...new Set(docs.map((doc) => idOf(doc.course)).filter((id) => id !== null))]
  if (!courses.length) return
  const today = astanaToday()
  const { docs: launches } = await payload.find({
    collection: 'launches',
    where: {
      and: [
        { course: { in: courses } },
        { end: { greater_than_equal: dayToDate(today) } },
        { status: { not_equals: 'cancelled' } },
        { missing: { not_equals: true } },
      ],
    },
    pagination: false,
    ...options,
  })
  for (const doc of docs) {
    const own = launches.filter((launch) => idOf(launch.course) === idOf(doc.course))
    const launch = openedLaunch({ launch: idOf(doc.launch) }, own, today)
    if (!launch) continue
    await payload.update({
      collection: 'course-subscriptions',
      id: doc.id,
      data: {
        status: 'opened',
        openedAt: new Date().toISOString(),
        openedLaunch: launch.id,
        mail: mailConfigured() ? 'pending' : 'off',
        mailTries: 0,
        task: bitrix24Client() ? 'pending' : 'off',
        taskTries: 0,
      },
      ...options,
    })
    report.opened++
  }
}

/**
 * Где ставить дело: лид заявки резерва или сделка заказа из корзины — только если они уже дошли
 * до Битрикс24.
 */
async function ownerOf(payload: Payload, doc: CourseSubscription, options: Opts) {
  const requestId = idOf(doc.request)
  const orderId = idOf(doc.order)
  const where: Where =
    requestId !== null ? { request: { equals: requestId } } : { order: { equals: orderId } }
  if (requestId === null && orderId === null) return null
  const { docs } = await payload.find({
    collection: 'crm-deliveries',
    where,
    limit: 1,
    ...options,
  })
  const delivery = docs[0]
  if (delivery?.state !== 'sent' || !delivery.externalId) return null
  return {
    id: delivery.externalId,
    type: requestId !== null ? ('lead' as const) : ('deal' as const),
  }
}

/** Письмо и дело по одной открывшейся подписке. Ошибки записываются в подписку, не бросаются. */
async function notify(
  payload: Payload,
  doc: CourseSubscription,
  report: OpeningReport,
  options: Opts,
) {
  const steps = pendingSteps(doc)
  if (!steps.mail && !steps.task) return
  // По очереди, а не параллельно: внутри транзакции (хук запуска) запросы идут одним подключением.
  const one = { disableErrors: true, ...options } as const
  const course = await payload.findByID({
    collection: 'courses',
    id: idOf(doc.course) ?? 0,
    ...one,
  })
  const launch = await payload.findByID({
    collection: 'launches',
    id: idOf(doc.openedLaunch) ?? 0,
    ...one,
  })
  const request = await payload.findByID({
    collection: 'course-requests',
    id: idOf(doc.request) ?? 0,
    ...one,
  })
  const order = request
    ? null
    : await payload.findByID({ collection: 'orders', id: idOf(doc.order) ?? 0, ...one })
  if (!course || !launch) {
    await payload.update({
      collection: 'course-subscriptions',
      id: doc.id,
      data: { mail: 'off', task: 'off', lastError: 'Курс или группа удалены из админки' },
      ...options,
    })
    return
  }
  const shown = launchText(launch)
  const patch: Partial<CourseSubscription> = {}
  const errors: string[] = []
  let mail = doc.mail
  if (steps.mail) {
    const settings = await payload.findGlobal({ slug: 'site-settings', ...options })
    const contacts = toContacts(settings)
    const letter = openingMail({
      name: doc.name,
      course: course.title,
      period: shown.period,
      format: shown.format,
      url: `${siteUrl()}/courses/${course.slug ?? course.id}`,
      phone: contacts.callPhone?.label ?? null,
    })
    const sent = await sendMail({
      to: [doc.email],
      ...letter,
      replyTo: contacts.email ?? undefined,
    })
    mail = sent.ok ? 'sent' : 'failed'
    patch.mail = mail
    patch.mailTries = (doc.mailTries ?? 0) + 1
    if (sent.ok) report.mailed++
    else errors.push(`Письмо: ${sent.error}`)
  }
  if (steps.task) {
    const client = bitrix24Client()
    const owner = await ownerOf(payload, doc, options)
    patch.taskTries = (doc.taskTries ?? 0) + 1
    if (!client) patch.task = 'off'
    else if (!owner) {
      patch.task = 'failed'
      errors.push('Дело: заявка или заказ ещё не дошли до Битрикс24, повторю позже')
    } else
      try {
        await client.addOpenedTodo({
          leadId: owner.id,
          ownerType: owner.type,
          number: request?.number ?? order?.number ?? '',
          course: course.title,
          launch: `${shown.period}, ${shown.format}`,
          name: doc.name,
          phone: doc.phone,
          email: doc.email,
          mailed: mail === 'sent',
          now: new Date(),
        })
        patch.task = 'sent'
        report.tasks++
      } catch (error) {
        patch.task = 'failed'
        errors.push(`Дело: ${error instanceof Error ? error.message : 'ошибка'}`.slice(0, 300))
      }
  }
  patch.lastError = errors.join('; ') || null
  report.errors.push(...errors.map((e) => `${doc.email}: ${e}`))
  await payload.update({ collection: 'course-subscriptions', id: doc.id, data: patch, ...options })
}

/**
 * Проверка подписок на открытие записи: ночью после чтения таблицы, по кнопке в админке и после
 * правки запуска (галочка «Открыть продажу раньше»). courseId — только подписки этого курса.
 */
export async function checkOpenings(
  payload: Payload,
  courseId: number | null = null,
  req?: PayloadRequest,
): Promise<OpeningReport> {
  const options: Opts = req ? { ...base, req } : base
  const report: OpeningReport = { opened: 0, mailed: 0, tasks: 0, errors: [] }
  await markOpened(payload, courseId, report, options)
  const where: Where[] = [
    { status: { equals: 'opened' } },
    {
      or: [
        { and: [{ mail: { in: ['pending', 'failed'] } }, { mailTries: { less_than: MAX_TRIES } }] },
        { and: [{ task: { in: ['pending', 'failed'] } }, { taskTries: { less_than: MAX_TRIES } }] },
      ],
    },
  ]
  if (courseId !== null) where.push({ course: { equals: courseId } })
  const { docs } = await payload.find({
    collection: 'course-subscriptions',
    where: { and: where },
    limit: 50,
    ...options,
  })
  for (const doc of docs) {
    try {
      await notify(payload, doc, report, options)
    } catch (error) {
      console.error('Подписка на открытие записи: ошибка', doc.id, error)
      report.errors.push(`${doc.email}: ошибка на сервере`)
    }
  }
  return report
}

/** Итог проверки словами — для кнопки в админке и журнала. */
export function openingText(report: OpeningReport) {
  if (!report.opened && !report.mailed && !report.tasks && !report.errors.length)
    return 'Новых открытий записи нет: все подписчики ждут.'
  const parts = [
    `Открылась запись у подписок: ${report.opened}`,
    `писем отправлено: ${report.mailed}`,
    `дел менеджерам поставлено: ${report.tasks}`,
  ]
  const errors = report.errors.length ? ` Ошибки: ${report.errors.slice(0, 5).join('; ')}.` : ''
  return `${parts.join(', ')}.${errors}`
}
