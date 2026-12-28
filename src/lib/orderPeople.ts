import type { Payload, PayloadRequest } from 'payload'
import { normalizeEmail } from '@/domain/cabinet.mjs'
import { clientLaunch } from '@/domain/clientLetter.mjs'
import { placeHeld } from '@/domain/orderMoney.mjs'
import { emptyPlaces, emptySeats, type Person, readPeople } from '@/domain/orderPeople.mjs'
import { isLive } from '@/domain/orderPlaces.mjs'
import type { Order } from '../../payload-types'
import { enrollOrder } from './cabinet/enroll'
import { orderByKey } from './halyk'
import { withOrder } from './orderMoney/lock'
import { siteUrl } from './seo'
import { notifyPeople } from './telegram/notify'

const options = { overrideAccess: true, depth: 0 } as const

/** Страница «Кто будет учиться»: та же пара «номер и ключ», что у оплаты и счёта. */
export const peoplePath = (number: string, key: string) =>
  `/pay/${encodeURIComponent(number)}/people?${new URLSearchParams({ key })}`

export const peopleUrl = (number: string, key: string) => `${siteUrl()}${peoplePath(number, key)}`

/** Организация оплатила, а кто учится — ещё не вписала. */
export const needsPeople = (order: Order) =>
  order.buyer.type === 'company' && placeHeld(order) && emptyPlaces(order.items) > 0

/** Курс на странице: сколько мест без имени и кто уже вписан (только имена). */
export type PeopleCourse = {
  id: string
  title: string
  when: string | null
  free: number
  names: string[]
}

export const peopleCourses = (order: Order): PeopleCourse[] =>
  (order.items ?? []).flatMap((item) =>
    item.id && isLive(item)
      ? [
          {
            id: item.id,
            title: item.courseTitle,
            when: item.launchText ? clientLaunch(item.launchText) : null,
            free: emptySeats(item),
            names: (item.listeners ?? []).map((person) => person.name),
          },
        ]
      : [],
  )

/** Место в группе кабинета появилось с оплатой без имени — вписываем туда сотрудника. */
async function fillMember(req: PayloadRequest, seatKey: string, person: Person) {
  const { docs } = await req.payload.find({
    collection: 'group-members',
    where: { and: [{ seatKey: { equals: seatKey } }, { email: { exists: false } }] },
    limit: 1,
    req,
    ...options,
  })
  const member = docs[0]
  if (!member) return
  await req.payload.update({
    collection: 'group-members',
    id: member.id,
    data: { name: person.name, phone: person.phone, email: normalizeEmail(person.email) },
    context: { enrolling: true },
    req,
    ...options,
  })
}

export type PeopleResult =
  | { status: 'saved'; left: number }
  | { status: 'invalid'; errors: Record<string, string> }
  | { status: 'not_found' }
  | { status: 'closed' }

/**
 * Записать сотрудников: только на места без имени — вписанных раньше ссылка из письма не меняет, это
 * делает менеджер. Заказ под замком: два открытых окна не займут одно место дважды.
 */
export async function savePeople(
  payload: Payload,
  number: string,
  key: string,
  raw: unknown,
): Promise<PeopleResult> {
  const found = await orderByKey(payload, number, key)
  if (!found) return { status: 'not_found' }
  let added: string[] = []
  const result = await withOrder<PeopleResult>(payload, found.id, async (order, req) => {
    if (!needsPeople(order)) return { status: 'closed' }
    const items = order.items ?? []
    const checked = readPeople(raw, items)
    if (!checked.ok) return { status: 'invalid', errors: checked.errors }
    const next = items.map((item) => ({
      ...item,
      listeners: [...(item.listeners ?? []), ...(checked.people.get(item.id ?? '') ?? [])],
    }))
    await payload.update({
      collection: 'orders',
      id: order.id,
      data: { items: next },
      req,
      ...options,
    })
    for (const item of items) {
      const start = item.listeners?.length ?? 0
      for (const [i, person] of (checked.people.get(item.id ?? '') ?? []).entries())
        await fillMember(req, `${order.id}:${item.id}:${start + i}`, person)
    }
    added = [...checked.people.values()].flat().map((person) => person.name)
    return { status: 'saved', left: emptyPlaces(next) }
  })
  if (result?.status === 'saved') {
    // Группы ещё не было (сбой при оплате) — сотрудники попадут в неё уже с именами.
    await enrollOrder(payload, found.id)
    await notifyPeople(payload, found, { names: added, left: result.left })
  }
  return result ?? { status: 'not_found' }
}
