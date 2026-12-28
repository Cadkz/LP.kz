import { adminRequest, reply } from '@/lib/adminApi'
import { launchLettersView, tellLaunch } from '@/lib/changes/launchLetters'
import { tellOrder } from '@/lib/changes/orderLetters'
import { orderChangesView } from '@/lib/changes/orderView'
import { transferOptions, transferOrder } from '@/lib/changes/transfer'
import type { MoneyReply } from '@/lib/orderMoney/reply'

export const maxDuration = 60

/**
 * «Группа изменилась» (аудит 28.12.2026, № 40 и 41): перевод в другую группу и письма о переносе, отмене,
 * переводе и возврате. Само отсюда ничего не уходит: письмо отправляет сотрудник кнопкой.
 */
export async function POST(request: Request) {
  const checked = await adminRequest(request, 30_000, ['admin', 'editor', 'manager'])
  if ('error' in checked) return checked.error
  const { payload, data, user } = checked
  const id = Number(data.id)
  if (!Number.isSafeInteger(id) || id <= 0) return reply({ error: 'Некорректный запрос' }, 400)
  const who = { id: Number(user.id), name: user.name?.trim() || user.email || 'Без имени' }
  const order = () => orderChangesView(payload, id, data.note)
  const launch = () => launchLettersView(payload, id, data.note)
  const done = async (result: MoneyReply, view: () => Promise<unknown>) =>
    result.ok
      ? reply({ message: result.message, view: await view() })
      : reply({ error: result.error }, result.status)
  const tell = { keys: data.keys, note: data.note, skip: data.skip === true }
  try {
    switch (data.action) {
      case 'order': {
        const view = await order()
        return view ? reply({ view }) : reply({ error: 'Заказ не найден.' }, 404)
      }
      case 'options': {
        const found = await payload.findByID({
          collection: 'orders',
          id,
          disableErrors: true,
          overrideAccess: true,
          depth: 0,
        })
        if (!found) return reply({ error: 'Заказ не найден.' }, 404)
        return reply({ options: await transferOptions(payload, found, String(data.itemId)) })
      }
      case 'transfer':
        return done(
          await transferOrder(
            payload,
            {
              orderId: id,
              key: data.key,
              itemId: data.itemId,
              from: data.from,
              to: data.to,
              seats: data.seats,
              reason: data.reason,
            },
            who,
          ),
          order,
        )
      case 'order-tell':
        return done(
          await tellOrder(payload, { orderId: id, event: data.event, ...tell }, who),
          order,
        )
      case 'launch':
        return reply({ view: await launch() })
      case 'launch-tell':
        return done(await tellLaunch(payload, { id, version: data.version, ...tell }, who), launch)
      default:
        return reply({ error: 'Неизвестный шаг' }, 400)
    }
  } catch (error) {
    console.error('Перевод и письма о переменах: ошибка шага', data.action, error)
    return reply(
      { error: 'Не получилось из-за ошибки на сервере. Обновите страницу и проверьте.' },
      500,
    )
  }
}
