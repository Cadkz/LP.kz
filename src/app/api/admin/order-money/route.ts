import { adminRequest, reply } from '@/lib/adminApi'
import { checkBankRefund } from '@/lib/orderMoney/cardRefund'
import { closeOrder, reopenOrder } from '@/lib/orderMoney/close'
import { cancelMark, markReceived } from '@/lib/orderMoney/mark'
import { refundMoney } from '@/lib/orderMoney/refund'
import type { MoneyReply } from '@/lib/orderMoney/reply'
import { loadOrderMoney } from '@/lib/orderMoney/view'

export const maxDuration = 60

/**
 * Блок «Оплата» в карточке заказа: показать деньги, отметить оплату, отменить отметку, записать возврат,
 * спросить банк о возврате на карту, закрыть заказ и вернуть в работу. Смотреть может любой сотрудник, менять — только с галочкой «Может
 * отмечать оплату заказов» у пользователя (владелец, 15.12.2026). Суммы считает сервер.
 */
export async function POST(request: Request) {
  const checked = await adminRequest(request, 10_000, ['admin', 'editor', 'manager'])
  if ('error' in checked) return checked.error
  const { payload, data, user } = checked
  const orderId = Number(data.orderId)
  if (!Number.isSafeInteger(orderId) || orderId <= 0)
    return reply({ error: 'Некорректный запрос' }, 400)
  const allowed = user.canMarkPaid === true
  const who = { id: Number(user.id), name: user.name?.trim() || user.email || 'Без имени' }
  const actions: Record<string, () => Promise<MoneyReply>> = {
    mark: () =>
      markReceived(
        payload,
        {
          orderId,
          key: data.key,
          what: data.what,
          amount: data.amount,
          method: data.method,
          seen: data.seen,
        },
        who,
      ),
    cancel: () => cancelMark(payload, { orderId, markId: data.markId, reason: data.reason }, who),
    refund: () =>
      refundMoney(
        payload,
        {
          orderId,
          key: data.key,
          method: data.method,
          amount: data.amount,
          place: data.place,
          seats: data.seats,
          reason: data.reason,
          seen: data.seen,
        },
        who,
      ),
    'refund-check': () =>
      checkBankRefund(
        payload,
        { orderId, place: data.place, seats: data.seats, reason: data.reason },
        who,
      ),
    close: () => closeOrder(payload, { orderId, reason: data.reason }, who),
    reopen: () => reopenOrder(payload, { orderId }),
  }
  const view = () => loadOrderMoney(payload, orderId, { allowed, admin: user.role === 'admin' })
  try {
    if (data.action === 'view') {
      const money = await view()
      return money ? reply({ money }) : reply({ error: 'Заказ не найден.' }, 404)
    }
    const action = typeof data.action === 'string' ? actions[data.action] : undefined
    if (!action) return reply({ error: 'Неизвестный шаг' }, 400)
    if (!allowed)
      return reply({ error: 'Отмечать оплату могут только назначенные сотрудники.' }, 403)
    const result = await action()
    if (!result.ok) return reply({ error: result.error }, result.status)
    return reply({ message: result.message, money: await view() })
  } catch (error) {
    console.error('Оплата заказа: ошибка шага', data.action, error)
    return reply(
      { error: 'Не получилось из-за ошибки на сервере. Обновите страницу и проверьте историю.' },
      500,
    )
  }
}
