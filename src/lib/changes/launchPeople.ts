import type { Payload } from 'payload'
import { normalizeEmail } from '@/domain/cabinet.mjs'
import {
  changeKind,
  changeVersion,
  knownState,
  type LaunchState,
  launchState,
} from '@/domain/launchChanges.mjs'
import { placeHeld } from '@/domain/orderMoney.mjs'
import type { ClientNotice, Launch, Order } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { readTransfers } from './transfer'

const options = { overrideAccess: true, depth: 0 } as const
type Item = NonNullable<Order['items']>[number]

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Человек, которого касается перемена группы. */
export type LaunchPerson = {
  /** Почта, а без неё — телефон или номер ученика. */
  key: string
  name: string
  email: string | null
  phone: string | null
  /** Оформлял заказ: ему — про деньги. */
  payer: boolean
  /** Место оплачено или забронировано. */
  held: boolean
  status: string
  lesson: { order: Order; item: Item } | null
  /** О чём он ещё не знает; null — знает всё. */
  pending: ReturnType<typeof changeKind>
  /** Какой он помнит группу. */
  known: LaunchState
  notice: ClientNotice | null
}

type Draft = Omit<LaunchPerson, 'pending' | 'known' | 'notice'> & { since: string }

/** Как записан: деньги пришли, ждём оплату или это резерв. */
function statusOf(order: Order, item: Item) {
  if (item.path === 'reserve') return 'Резерв'
  if (!placeHeld(order)) return 'Не оплачено'
  return (order.leftToPay ?? 0) > 0 ? 'Бронь' : 'Оплачено'
}

/** Заказ до корзины (04–07.12) — на один курс, без строк. */
const oldItem = (order: Order): Item => ({
  path: 'pay',
  courseTitle: order.courseTitle ?? 'Курс',
  seats: order.seats ?? 1,
  launch: order.launch,
  listeners: order.listeners,
})

/** Покупатель и слушатели заказа по этой группе. */
function orderPeople(order: Order, launchId: number): Draft[] {
  const items = order.items?.length ? order.items : [oldItem(order)]
  return items
    .filter((item) => relId(item.launch) === launchId && item.path !== 'request' && !item.refusedAt)
    .flatMap((item) => {
      const moved = readTransfers(order)
        .filter((row) => row.item === item.id && row.to.launch === launchId)
        .map((row) => row.at)
      const common = {
        held: item.path !== 'reserve' && placeHeld(order),
        status: statusOf(order, item),
        lesson: { order, item },
        since: [order.createdAt, ...moved].sort().at(-1) ?? order.createdAt,
      }
      const buyer = normalizeEmail(order.buyer.email) || null
      return [
        {
          ...common,
          key: buyer ?? order.buyer.phone,
          name: [order.buyer.company, order.buyer.name].filter(Boolean).join(', '),
          email: buyer,
          phone: order.buyer.phone,
          payer: true,
        },
        ...(item.listeners ?? []).map((person) => {
          const email = normalizeEmail(person.email) || null
          return {
            ...common,
            key: email ?? (person.phone || person.name),
            name: person.name,
            email,
            phone: person.phone || null,
            payer: false,
          }
        }),
      ]
    })
}

/** Ученики, которых в группу добавил сотрудник: заказа у них нет. */
async function manualPeople(payload: Payload, launchId: number): Promise<Draft[]> {
  const { docs } = await payload.find({
    collection: 'group-members',
    where: {
      and: [
        { 'group.launch': { equals: launchId } },
        { source: { equals: 'manual' } },
        { blocked: { not_equals: true } },
      ],
    },
    pagination: false,
    ...options,
  })
  return docs.map((member) => ({
    key: member.email || member.phone || `ученик-${member.id}`,
    name: member.name,
    email: member.email ?? null,
    phone: member.phone ?? null,
    payer: false,
    held: true,
    status: 'Добавил сотрудник',
    lesson: null,
    since: member.createdAt,
  }))
}

/** Один человек — одна строка: он и покупатель, и слушатель, а заказов может быть два. */
function unite(people: Draft[]) {
  const byKey = new Map<string, Draft>()
  for (const person of people) {
    const same = byKey.get(person.key)
    if (!same) {
      byKey.set(person.key, person)
      continue
    }
    const main = same.held || !person.held ? same : person
    byKey.set(person.key, {
      ...main,
      payer: same.payer || person.payer,
      since: same.since < person.since ? same.since : person.since,
    })
  }
  return [...byKey.values()]
}

/** Все, кого касается группа, и что каждый о ней ещё не знает. Оплатившие — первыми. */
export async function launchPeople(payload: Payload, launch: Launch): Promise<LaunchPerson[]> {
  const [{ docs: orders }, manual, { docs: notices }] = await Promise.all([
    payload.find({
      collection: 'orders',
      where: {
        and: [
          { or: [{ 'items.launch': { equals: launch.id } }, { launch: { equals: launch.id } }] },
          { mode: { equals: siteMode() } },
          { moneyState: { not_in: ['closed', 'refunded'] } },
        ],
      },
      sort: 'createdAt',
      pagination: false,
      ...options,
    }),
    manualPeople(payload, launch.id),
    payload.find({
      collection: 'client-notices',
      where: {
        and: [{ launch: { equals: launch.id } }, { kind: { in: ['move', 'cancel', 'restore'] } }],
      },
      sort: 'createdAt',
      pagination: false,
      ...options,
    }),
  ])
  const now = launchState(launch)
  const version = changeVersion(launch.changes)
  return unite([...orders.flatMap((order) => orderPeople(order, launch.id)), ...manual])
    .map(({ since, ...person }): LaunchPerson => {
      const own = notices.filter((notice) => notice.person === person.key)
      const told = own
        .filter((notice) => notice.state === 'sent' || notice.state === 'skipped')
        .map((notice) => notice.version ?? '')
      const known = knownState(launch.changes, [since, ...told].sort().at(-1) ?? since, now)
      return {
        ...person,
        known,
        pending: changeKind(known, now),
        notice: own.findLast((notice) => notice.version === version) ?? null,
      }
    })
    .sort((a, b) => Number(b.held) - Number(a.held))
}
