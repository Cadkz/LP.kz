import type { Payload } from 'payload'
import type { PayNextInfo } from '@/components/PayNext/PayNext'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import { lastPayDay, untilText } from '@/domain/invoiceTime.mjs'
import { dateToDay } from '@/domain/launchSync.mjs'
import { placeHeld } from '@/domain/orderMoney.mjs'
import type { Order } from '../../payload-types'
import { cabinetEnabled } from './cabinet/viewer'
import { formatKzt } from './format'
import { centerAddress, lessonRows, orderLessons, orderUntil } from './sales/lessons'

/** Из карточки письма на странице оплаты — только то, что нужно, чтобы прийти на первое занятие. */
const ROWS = new Set(['Первое занятие', 'Время', 'Где'])

/** Что дальше после оплаты: первое занятие, срок доплаты, кабинет. Денег по заказу нет — null. */
export async function payNext(
  payload: Payload,
  order: Order,
  due: number,
): Promise<{ until: string | null; info: PayNextInfo } | null> {
  if (!placeHeld(order)) return null
  const [lessons, { address }, cabinet] = await Promise.all([
    orderLessons(payload, order),
    centerAddress(payload),
    cabinetEnabled(),
  ])
  const today = astanaToday()
  const left = order.leftToPay ?? 0
  const until = left > 0 ? orderUntil(lessons, today) : null
  const ownDates = left > 0 && !until && lessons.length > 1
  return {
    until,
    info: {
      courses: lessons.map(({ item, launch }) => ({
        title: item.courseTitle,
        rows: [
          ...lessonRows(launch, address).filter(([label]) => ROWS.has(label)),
          ...(ownDates
            ? [
                ['Доплата', untilText(lastPayDay(dateToDay(launch.start), today))] as [
                  string,
                  string,
                ],
              ]
            : []),
        ],
      })),
      rest: left
        ? `${formatKzt(left)} ${untilText(until)}${due ? '' : ': менеджер пришлёт счёт'}`
        : null,
      online: lessons.some(({ launch }) => launch.format !== 'offline'),
      cabinetEmail: cabinet && order.buyer.email ? order.buyer.email : null,
      company: order.buyer.type === 'company',
      mailed: Boolean(order.buyer.email),
    },
  }
}
