import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import type { Payload, PayloadRequest } from 'payload'
import { accessLastDay, normalizeEmail } from '@/domain/cabinet.mjs'
import { dateToDay, dayToDate } from '@/domain/launchSync.mjs'
import { lessonDays, refreshLessons } from '@/domain/lessonDays.mjs'
import { placeHeld } from '@/domain/orderMoney.mjs'
import { isLive } from '@/domain/orderPlaces.mjs'
import type { Launch, Order, StudyGroup } from '../../../payload-types'
import { siteMode } from '../courseRequest'
import { withOrder } from '../orderMoney/lock'

const options = { overrideAccess: true, depth: 0 } as const
/** Метка для хуков: запись делает сайт, а не сотрудник в админке. */
const CONTEXT = { enrolling: true }

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

type Seat = {
  key: string
  launch: number
  name: string
  email: string | null
  phone: string | null
}

/** Места заказа: слушатель — место. Слушателей вписано меньше, чем мест, — место без имени. */
function orderSeats(order: Order): Seat[] {
  // Заказы до корзины (04–07.12) — на один курс, без строк.
  const items = order.items?.length
    ? order.items.filter(isLive)
    : [{ id: 'one', launch: order.launch, seats: order.seats ?? 1, listeners: order.listeners }]
  return items.flatMap((item, row) => {
    const launch = relId(item.launch)
    if (!launch) return []
    const people = item.listeners ?? []
    return Array.from({ length: Math.max(people.length, item.seats) }, (_, i) => ({
      key: `${order.id}:${item.id ?? row}:${i}`,
      launch,
      name: people[i]?.name?.trim() || `Слушатель ${i + 1} (не указан)`,
      email: normalizeEmail(people[i]?.email) || null,
      phone: people[i]?.phone?.trim() || null,
    }))
  })
}

const gives = (order: Order) => placeHeld(order) && order.mode === siteMode()

/** Записать в группу места заказа, которых там ещё нет. Записанных не трогаем: их правит сотрудник. */
async function addSeats(req: PayloadRequest, order: Order, groupId: number, seats: Seat[]) {
  if (!seats.length) return 0
  const { docs } = await req.payload.find({
    collection: 'group-members',
    where: { seatKey: { in: seats.map((seat) => seat.key) } },
    pagination: false,
    select: { seatKey: true },
    req,
    ...options,
  })
  const known = new Set(docs.map((doc) => doc.seatKey))
  let added = 0
  for (const { key, name, email, phone } of seats) {
    if (known.has(key)) continue
    await req.payload.create({
      collection: 'group-members',
      data: {
        group: groupId,
        name,
        email,
        phone,
        source: 'order',
        order: order.id,
        seatKey: key,
      },
      context: CONTEXT,
      req,
      ...options,
    })
    added += 1
  }
  return added
}

/** Группа запуска: есть — она, нет — новая с уроками по дням. Отменённый запуск группы не получает. */
export async function ensureGroup(req: PayloadRequest, launchId: number) {
  const { docs } = await req.payload.find({
    collection: 'study-groups',
    where: { launch: { equals: launchId } },
    limit: 1,
    req,
    ...options,
  })
  if (docs[0]) return docs[0].id
  const launch = await req.payload.findByID({
    collection: 'launches',
    id: launchId,
    disableErrors: true,
    req,
    ...options,
  })
  if (!launch || launch.status === 'cancelled') return null
  const group = await req.payload.create({
    collection: 'study-groups',
    data: { launch: launchId },
    context: CONTEXT,
    req,
    ...options,
  })
  return group.id
}

/**
 * После любой перемены денег по заказу: деньги пришли — слушатели попадают в группы своих запусков
 * (группы ещё нет — заводится). Отмену здесь не обрабатываем: доступ считается по заказу при входе.
 * Ошибка оплату не ломает: планировщик повторит (enrollMissing).
 */
export async function enrollOrder(payload: Payload, orderId: number) {
  // Две оплаты одной новой группы разом: вторая упрётся в уникальный запуск — повторяем.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await withOrder(payload, orderId, async (order, req) => {
        if (!gives(order)) return 0
        const seats = orderSeats(order)
        let added = 0
        for (const launch of new Set(seats.map((seat) => seat.launch))) {
          const group = await ensureGroup(req, launch)
          if (group === null) continue
          const own = seats.filter((seat) => seat.launch === launch)
          added += await addSeats(req, order, group, own)
        }
        return added
      })
    } catch (error) {
      if (attempt === 3) console.error('Личный кабинет: ученики заказа не записаны', orderId, error)
    }
  }
  return null
}

/** Новая группа: записать всех, кто уже оплатил этот запуск. В той же транзакции, что и группа. */
export async function enrollLaunch(req: PayloadRequest, group: StudyGroup) {
  const launch = relId(group.launch)
  if (!launch) return
  const { docs } = await req.payload.find({
    collection: 'orders',
    where: {
      and: [
        { or: [{ 'items.launch': { equals: launch } }, { launch: { equals: launch } }] },
        { received: { greater_than: 0 } },
      ],
    },
    sort: 'createdAt',
    pagination: false,
    req,
    ...options,
  })
  for (const order of docs)
    if (gives(order))
      await addSeats(
        req,
        order,
        group.id,
        orderSeats(order).filter((seat) => seat.launch === launch),
      )
}

/** Планировщик: оплаченные заказы, из которых никто не попал в группу (сбой или оплата до кабинета). */
export async function enrollMissing(payload: Payload) {
  const { rows } = await (payload.db as unknown as PostgresAdapter).drizzle.execute(sql`
    select o.id from orders o
    where o.received > 0 and o.money_state not in ('closed', 'refunded') and o.mode = ${siteMode()}
      and not exists (select 1 from group_members m where m.order_id = o.id)
      and (o.launch_id is not null or exists (
        select 1 from orders_items i join launches l on l.id = i.launch_id
        where i._parent_id = o.id and i.path in ('pay', 'confirm') and i.refused_at is null and l.status <> 'cancelled'))
    order by o.id desc limit 50`)
  let added = 0
  for (const row of rows)
    added += (await enrollOrder(payload, Number((row as { id: number }).id))) ?? 0
  return added
}

const launchDays = (launch: Partial<Launch>) =>
  lessonDays({
    start: dateToDay(launch.start),
    end: dateToDay(launch.end),
    days: launch.days,
  })

/**
 * У запуска поменялись даты (таблица или админка): уроки переезжают на новые дни вместе со ссылками.
 * Дни, которые сотрудник уже поправил сам, не трогаем — просим проверить.
 */
export async function moveLessons(req: PayloadRequest, before: Launch, launch: Launch) {
  const next = launchDays(launch)
  const old = launchDays(before)
  if (next.days.join() === old.days.join()) return
  const { docs } = await req.payload.find({
    collection: 'study-groups',
    where: { launch: { equals: launch.id } },
    limit: 1,
    req,
    ...options,
  })
  const group = docs[0]
  if (!group) return
  const current = (group.lessons ?? []).map((lesson) => dateToDay(lesson.date)).join()
  const lessons =
    current === old.days.join() ? refreshLessons(group.lessons ?? [], next.days) : null
  await req.payload.update({
    collection: 'study-groups',
    id: group.id,
    data: {
      label: launch.label,
      checkDates: !lessons || !next.sure || lessons.length !== next.days.length,
      ...(lessons
        ? {
            lessons: lessons.map((lesson) => ({
              ...lesson,
              date: lesson.date ? dayToDate(dateToDay(lesson.date)) : null,
            })),
          }
        : {}),
    },
    context: CONTEXT,
    req,
    ...options,
  })
}

/** Последний день доступа ученика к урокам группы. */
export const memberLastDay = (accessUntil: string | null | undefined, courseEnd: string) =>
  accessLastDay(dateToDay(accessUntil) || null, courseEnd || null)
