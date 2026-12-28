import type { Payload } from 'payload'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { shortCourseTitle } from '@/domain/courseTitle.mjs'
import { dateToDay, dayToDate, saleState } from '@/domain/launchSync.mjs'
import { untoldLaunches, untoldOrders } from './changes/pending'

/** Строка «Требует внимания»: что случилось и куда нажать. */
export type AdminAlert = { text: string; href: string; action: string }

/** Письма о переменах: эту строку видит и менеджер. */
export const LETTERS = '/admin/letters'

/** Сколько групп и заказов поменялись, а людям не сказали. Сбой счёта рабочий стол не ломает. */
async function untoldCount(payload: Payload) {
  try {
    const [launches, orders] = await Promise.all([untoldLaunches(payload), untoldOrders(payload)])
    return { launches: launches.length, orders: orders.length }
  } catch (error) {
    console.error('Рабочий стол: перемены не посчитаны', error)
    return { launches: 0, orders: 0 }
  }
}

const WEEK = 7 * 24 * 60 * 60 * 1000

/**
 * Всё для рабочего стола админки: новое за неделю, что требует внимания, ближайшие группы. Только
 * счётчики и пять строк — лишнего из базы не читаем.
 */
export async function adminHome(payload: Payload) {
  const since = new Date(Date.now() - WEEK).toISOString()
  const today = dayToDate(astanaToday())
  const count = (
    collection: Parameters<Payload['count']>[0]['collection'],
    where: NonNullable<Parameters<Payload['count']>[0]['where']>,
  ) => payload.count({ collection, where, overrideAccess: true }).then((r) => r.totalDocs)

  const [untold, orders, requests, noCourse, failed, noTrainer, launches] = await Promise.all([
    untoldCount(payload),
    count('orders', { createdAt: { greater_than: since } }),
    count('course-requests', { createdAt: { greater_than: since } }),
    count('launches', {
      and: [
        { start: { greater_than_equal: today } },
        { course: { exists: false } },
        { missing: { not_equals: true } },
        { status: { not_equals: 'cancelled' } },
      ],
    }),
    count('crm-deliveries', { state: { in: ['failed', 'dead'] } }),
    count('trainers', {
      and: [
        { status: { equals: 'published' } },
        { photo: { exists: false } },
        { photoUrl: { exists: false } },
      ],
    }),
    payload.find({
      collection: 'launches',
      where: {
        and: [
          { start: { greater_than_equal: today } },
          { course: { exists: true } },
          { missing: { not_equals: true } },
          { status: { not_equals: 'cancelled' } },
        ],
      },
      sort: 'start',
      limit: 6,
      depth: 1,
      overrideAccess: true,
      select: {
        start: true,
        end: true,
        status: true,
        earlySale: true,
        missing: true,
        course: true,
        trainer: true,
        seatsFree: true,
      },
      populate: { courses: { title: true, shortTitle: true }, trainers: { title: true } },
    }),
  ])

  const alerts: AdminAlert[] = []
  if (untold.launches || untold.orders)
    alerts.push({
      text: `Людям ещё не сообщили о переменах. ${[
        untold.launches ? `Групп: ${untold.launches}` : '',
        untold.orders ? `${untold.launches ? 'заказов' : 'Заказов'}: ${untold.orders}` : '',
      ]
        .filter(Boolean)
        .join(', ')}.`,
      href: LETTERS,
      action: 'Проверить и отправить',
    })
  if (noCourse)
    alerts.push({
      text: `Групп в расписании без курса на сайте: ${noCourse}. Посетители их не видят.`,
      href: '/admin/schedule',
      action: 'Выбрать курс',
    })
  if (failed)
    alerts.push({
      text: `Не ушло в Битрикс24: ${failed}.`,
      href: '/admin/bitrix24',
      action: 'Посмотреть',
    })
  if (noTrainer)
    alerts.push({
      text: `Тренеров без фотографии: ${noTrainer}.`,
      href: '/admin/collections/trainers',
      action: 'Добавить фото',
    })
  return {
    orders,
    requests,
    alerts,
    groups: launches.docs.map((doc) => ({
      id: doc.id,
      start: dateToDay(doc.start).split('-').reverse().slice(0, 2).join('.'),
      title:
        doc.course && typeof doc.course === 'object'
          ? shortCourseTitle(doc.course.title, doc.course.shortTitle)
          : 'Без курса',
      trainer: doc.trainer && typeof doc.trainer === 'object' ? doc.trainer.title : null,
      open: saleState(doc, astanaToday()) === 'sale',
      seats: doc.seatsFree ?? null,
    })),
  }
}
