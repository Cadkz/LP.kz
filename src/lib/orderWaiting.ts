import { type WaitingKind, waitingKinds } from '@/domain/cart.mjs'
import { isRecordedCourse } from '@/domain/courseKind.mjs'
import type { Order } from '../../payload-types'

type Item = NonNullable<Order['items']>[number]

/** Строка заказа — заявка на курс в записи: группы и дат у неё нет. */
export const recordedItem = (item: Item) =>
  item.path === 'request' && isRecordedCourse(item.courseTitle)

/** Какие курсы заказа ждут без оплаты: резерв, заявка без даты, запись. */
export const orderWaiting = (order: Order): WaitingKind[] =>
  waitingKinds(
    (order.items ?? []).map((item) => ({ path: item.path, recorded: recordedItem(item) })),
  )
