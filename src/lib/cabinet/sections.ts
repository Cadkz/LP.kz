import { cache } from 'react'
import { cms } from '../payload'
import { diplomas, loadCourses } from './data'
import { hasOrders } from './orders'
import type { Subject, Viewer } from './viewer'

/** Курсы ученика — один раз на страницу: нужны и ей, и разделам сверху. */
export const coursesOf = cache(async (subject: Subject) => loadCourses(await cms(), subject))

export const ordersOf = cache(async (subject: Subject) => hasOrders(await cms(), subject))

/** Каких разделов у ученика нет: заказы — у кого платили другие, сертификаты — пока ни одного. */
export async function cabinetSections({ subject, student }: Viewer) {
  const [courses, orders] = await Promise.all([coursesOf(subject), ordersOf(subject)])
  return { orders, certificates: diplomas(courses, student).length > 0 }
}
