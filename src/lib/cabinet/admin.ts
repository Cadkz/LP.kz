import type { Payload } from 'payload'
import { ACCESS_LABELS, type AccessState } from '@/domain/cabinet.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { accessOf, loadGroups, memberOrders } from './data'

const options = { overrideAccess: true, depth: 0 } as const

/** Строка списка учеников в карточке группы (админка). */
export type MemberRow = {
  id: number
  name: string
  /** Подтвердил ученик — так печатать в сертификате. */
  certificateName: string | null
  email: string | null
  phone: string | null
  access: AccessState
  accessLabel: string
  /** «26.01.2028» */
  until: string | null
  order: { id: number; number: string } | null
  /** Загруженный файл сертификата; открыть его по этому адресу может только сотрудник. */
  certificate: { title: string; href: string } | null
}

const dots = (day: string | null) => (day ? day.split('-').reverse().join('.') : null)

/** Ученики группы с доступом на сегодня — по тем же правилам, что видит сам ученик. */
export async function groupRows(payload: Payload, groupId: number): Promise<MemberRow[] | null> {
  const group = (await loadGroups(payload, [groupId])).get(groupId)
  if (!group) return null
  const { docs } = await payload.find({
    collection: 'group-members',
    where: { group: { equals: groupId } },
    sort: 'name',
    pagination: false,
    ...options,
    // Глубина 1 — имя файла сертификата.
    depth: 1,
  })
  const orders = await memberOrders(payload, docs)
  const today = astanaToday()
  return docs.map((doc) => {
    const { access, until } = accessOf(doc, group, orders, today)
    const orderId = doc.order && typeof doc.order === 'object' ? doc.order.id : doc.order
    const file = doc.certificate && typeof doc.certificate === 'object' ? doc.certificate : null
    const order = orderId ? orders.get(orderId) : undefined
    return {
      id: doc.id,
      name: doc.name,
      certificateName: doc.nameConfirmedAt ? (doc.certificateName ?? null) : null,
      email: doc.email ?? null,
      phone: doc.phone ?? null,
      access,
      accessLabel: ACCESS_LABELS[access],
      until: dots(until),
      order: order ? { id: order.id, number: order.number } : null,
      certificate: file
        ? { title: file.title ?? 'Сертификат', href: `/api/certificates/file/${file.filename}` }
        : null,
    }
  })
}

/** Группа запуска; с `create` — завести, если её ещё нет. */
export async function launchGroup(payload: Payload, launchId: number, create: boolean) {
  const { docs } = await payload.find({
    collection: 'study-groups',
    where: { launch: { equals: launchId } },
    limit: 1,
    ...options,
  })
  if (docs[0]) return { id: docs[0].id }
  if (!create) return null
  const launch = await payload.findByID({
    collection: 'launches',
    id: launchId,
    disableErrors: true,
    ...options,
  })
  if (!launch || !dateToDay(launch.start)) return null
  return {
    id: (
      await payload.create({ collection: 'study-groups', data: { launch: launchId }, ...options })
    ).id,
  }
}
