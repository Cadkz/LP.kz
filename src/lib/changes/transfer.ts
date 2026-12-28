import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { astanaToday, dayText } from '@/domain/courseSchedule.mjs'
import { shortCourseTitle } from '@/domain/courseTitle.mjs'
import { launchState } from '@/domain/launchChanges.mjs'
import { dateToDay, dayToDate } from '@/domain/launchSync.mjs'
import { placeHeld, readReason } from '@/domain/orderMoney.mjs'
import { isLive, pickSeats, seatList } from '@/domain/orderPlaces.mjs'
import type { Course, Launch, Order } from '../../../payload-types'
import { ensureGroup } from '../cabinet/enroll'
import { launchText } from '../courseRequest'
import { passToCrm } from '../crm/pass'
import { queueTransfer } from '../crm/transfer'
import { sqlIn, withOrder } from '../orderMoney/lock'
import { readSeats, renameSeats, rowId } from '../orderMoney/places'
import { fail, type MoneyReply, NO_ORDER, type Who } from '../orderMoney/reply'
import { syncPlaces } from '../sales/places'
import { applySeats, takenByItem } from '../sales/seats'
import { notifyTransfer } from '../telegram/notify'

const options = { overrideAccess: true, depth: 0 } as const
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const relId = (value: number | { id: number } | null | undefined) =>
  value && typeof value === 'object' ? value.id : (value ?? null)

/** Запись о переводе в заказе: кто, когда, откуда и куда. */
export type Transfer = {
  id: string
  at: string
  by: string
  reason: string
  /** Строка заказа, которую перевели. */
  item: string
  people: string[]
  from: { launch: number; course: string; was: string }
  to: { launch: number; text: string }
}

export const readTransfers = (order: Order) =>
  Array.isArray(order.transfers) ? (order.transfers as unknown as Transfer[]) : []

const FORMATS = { online: 'онлайн', offline: 'очно' } as const

/** «11–22 января 2027, 19:00–20:30, онлайн» — какой группа была: для писем и для истории. */
export function scheduleText(launch: Parameters<typeof launchState>[0]) {
  const { time } = launchState(launch)
  const { period } = launchText(launch as Launch)
  return [period, time, FORMATS[launch.format === 'offline' ? 'offline' : 'online']]
    .filter(Boolean)
    .join(', ')
}

/** Группа в заказе так, как её записывает корзина: «2701-ACAD, 12–25 января 2027, онлайн». */
function orderLaunch(launch: Launch) {
  const { period, format } = launchText(launch)
  return {
    launch: launch.id,
    launchText: [launch.code, period, format].filter(Boolean).join(', '),
    launchSnapshot: { code: launch.code ?? null, period, format },
  }
}

export type TransferOption = {
  id: number
  label: string
  /** Тот же курс — такие группы первыми. */
  same: boolean
  free: number | null
  price: number | null
}

/** Куда можно перевести: группы, которые ещё не начались, — сначала этого же курса. */
export async function transferOptions(payload: Payload, order: Order, itemId: string) {
  const item = (order.items ?? []).find((row) => row.id === itemId)
  const today = astanaToday()
  const { docs } = await payload.find({
    collection: 'launches',
    where: {
      and: [
        { start: { greater_than_equal: dayToDate(today) } },
        { status: { not_equals: 'cancelled' } },
        { missing: { not_equals: true } },
        { course: { exists: true } },
        { id: { not_equals: relId(item?.launch) ?? 0 } },
      ],
    },
    sort: 'start',
    pagination: false,
    overrideAccess: true,
    depth: 1,
  })
  const course = relId(item?.course)
  return docs
    .flatMap((launch): TransferOption[] => {
      const own = launch.course && typeof launch.course === 'object' ? launch.course : null
      if (!own) return []
      const free = launch.seatsFree ?? null
      return [
        {
          id: launch.id,
          label: [
            shortCourseTitle(own.title, own.shortTitle),
            scheduleText(launch),
            launch.code,
            free === null ? null : `свободно мест: ${free}`,
          ]
            .filter(Boolean)
            .join(' · '),
          same: own.id === course,
          free,
          price: launch.price ?? null,
        },
      ]
    })
    .sort((a, b) => Number(b.same) - Number(a.same))
}

type Input = {
  orderId: number
  key: unknown
  itemId: unknown
  /** Из какой группы — как видит менеджер: перевёл другой сотрудник — скажем об этом. */
  from: unknown
  to: unknown
  seats: unknown
  reason: unknown
}

/**
 * «Перевести в другую группу» (аудит 28.12.2026, № 41) — одно действие: заказ, места в прежней и новой
 * группе, ученики в кабинете — вместе, под замком заказа. Деньги и отметки не трогаем: цена остаётся той,
 * по которой человек купил; срок доплаты и напоминания считаются по группе из заказа — теперь по новой.
 * Письмо само не уходит. Переводим не всех — их места становятся отдельной строкой заказа.
 */
export async function transferOrder(payload: Payload, input: Input, who: Who): Promise<MoneyReply> {
  const { key } = input
  if (typeof key !== 'string' || !UUID.test(key)) return fail(400, 'Обновите страницу заказа.')
  const reason = readReason(input.reason) ?? ''
  const target = Number(input.to)
  if (!Number.isSafeInteger(target) || target <= 0) return fail(400, 'Выберите новую группу.')
  const saved = await withOrder(payload, input.orderId, async (order, req) => {
    const done = readTransfers(order)
    if (done.some((row) => row.id === key))
      return { reply: { ok: true, message: 'Уже переведено.' } as MoneyReply }
    const item = (order.items ?? []).find((row) => row.id === input.itemId)
    const fromId = relId(item?.launch)
    if (!item || !fromId || !isLive(item) || fromId !== Number(input.from))
      return { reply: fail(409, 'Заказ только что изменился. Обновите страницу и повторите.') }
    if (order.closedAt || order.moneyState === 'refunded')
      return { reply: fail(409, 'Заказ закрыт или деньги вернули — переводить некого.') }
    if (fromId === target) return { reply: fail(400, 'Человек уже в этой группе.') }
    // Обе группы под замком, по порядку номеров: места не уйдут другому заказу, пока мы переводим.
    const db = await sqlIn(payload, req)
    await db.execute(sql`
      select id from launches where id in (${fromId}, ${target}) order by id for update`)
    const { docs } = await payload.find({
      collection: 'launches',
      where: { id: { in: [fromId, target] } },
      pagination: false,
      req,
      overrideAccess: true,
      depth: 1,
    })
    const from = docs.find((launch) => launch.id === fromId)
    const to = docs.find((launch) => launch.id === target)
    const course = to?.course && typeof to.course === 'object' ? (to.course as Course) : null
    if (
      !to ||
      !course ||
      to.status === 'cancelled' ||
      to.missing ||
      dateToDay(to.start) < astanaToday()
    )
      return { reply: fail(409, 'В эту группу записать уже нельзя. Выберите другую.') }

    const all = seatList([item]).map((seat) => seat.key)
    const asked = readSeats(input.seats)
    const keys = asked.length ? asked : all
    const picked = keys.every((seat) => all.includes(seat))
      ? pickSeats(order.items ?? [], keys, rowId)
      : null
    const moved = picked?.items.find((row) => row.id === picked.picked[0])
    if (!picked || !moved?.id)
      return { reply: fail(409, 'Список людей изменился. Обновите страницу и повторите.') }
    const held = placeHeld(order)
    if (held && typeof to.seatsFree === 'number' && to.seatsFree < moved.seats)
      return {
        reply: fail(
          409,
          `В этой группе свободных мест: ${to.seatsFree}, а нужно ${moved.seats}. Добавьте места в карточке группы или выберите другую.`,
        ),
      }

    const taken = takenByItem(order)
    const other = relId(moved.course) !== course.id
    const next = {
      ...moved,
      ...orderLaunch(to),
      ...(other ? { course: course.id, courseTitle: course.title } : {}),
    }
    const people = (moved.listeners ?? []).map((person) => person.name)
    const transfer: Transfer = {
      id: key,
      at: new Date().toISOString(),
      by: who.name,
      reason,
      item: moved.id,
      people,
      from: { launch: fromId, course: moved.courseTitle, was: from ? scheduleText(from) : '' },
      to: { launch: target, text: scheduleText(to) },
    }
    const items = picked.items.map((row) => (row.id === moved.id ? next : row))
    await renameSeats(req, order.id, picked.moves)
    // Ученики в кабинете: вместе с анкетой, сертификатом и сроком доступа.
    if (held) {
      const group = await ensureGroup(req, target)
      if (group === null) throw new Error('Группа кабинета не создана')
      await payload.update({
        collection: 'group-members',
        where: { seatKey: { like: `${order.id}:${moved.id}:` } },
        data: { group },
        context: { enrolling: true },
        req,
        ...options,
      })
    }
    const changed = { ...order, items } as Order
    const seatsTaken = await applySeats(payload, req, changed, taken)
    await payload.update({
      collection: 'orders',
      id: order.id,
      data: { items, seatsTaken, transfers: [...done, transfer] },
      req,
      ...options,
    })
    const text = `Было: ${transfer.from.course}, ${transfer.from.was}. Стало: ${next.courseTitle}, ${transfer.to.text}.${people.length ? ` Кого: ${people.join(', ')}.` : ''} ${reason ? `Причина: ${reason}. ` : ''}Перевёл: ${who.name}.`
    const crmKey = await queueTransfer(payload, req, changed, key, text)
    return { reply: null, order: changed, transfer, title: next.courseTitle, crmKey }
  })
  if (!saved) return NO_ORDER
  if (saved.reply) return saved.reply
  const { order, transfer } = saved
  await notifyTransfer(payload, order, transfer.id, {
    people: transfer.people,
    from: `${transfer.from.course}, ${transfer.from.was}`,
    to: `${saved.title}, ${transfer.to.text}`,
    by: who.name,
  })
  await passToCrm(payload, saved.crmKey)
  // Учеников ещё не было в кабинете (сбой при оплате) — попадут сразу в новую группу.
  await syncPlaces(payload, order.id)
  return {
    ok: true,
    message: `Переведено: ${transfer.to.text}. Оплата осталась прежней. Письмо клиенту — ниже, в «Письмах о переменах».`,
  }
}

/** «11 января 2027» — для истории переводов. */
export const transferDay = (transfer: Transfer) => dayText(dateToDay(transfer.at), astanaToday())
