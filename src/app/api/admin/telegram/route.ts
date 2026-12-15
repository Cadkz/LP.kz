import { adminRequest, reply } from '@/lib/adminApi'
import { telegramSummaryNow } from '@/lib/sales/summary'
import { chooseGroup, resend, searchGroup, sendCheck } from '@/lib/telegram/admin'
import { loadChat } from '@/lib/telegram/chat'

export const maxDuration = 60

/** Страница «Telegram» в админке: найти и выбрать группу, проверить связь, сводка сейчас, досылка. */
export async function POST(request: Request) {
  const checked = await adminRequest(request, 1000)
  if ('error' in checked) return checked.error
  const { payload, data } = checked
  const action = typeof data.action === 'string' ? data.action : ''
  const send = (result: Awaited<ReturnType<typeof sendCheck>>) =>
    result.ok ? reply(result) : reply({ error: result.error }, 409)
  try {
    if (action === 'find') return send(await searchGroup(payload))
    if (action === 'check') return send(await sendCheck(payload))
    if (action === 'resend') return send(await resend(payload))
    if (action.startsWith('chat:')) return send(await chooseGroup(payload, action.slice(5)))
    if (action === 'summary') {
      if (!(await loadChat(payload)).chat)
        return reply({ error: 'Группа ещё не подключена. Нажмите «Найти группу».' }, 409)
      const now = new Date()
      await telegramSummaryNow(payload, now, `now:${now.toISOString()}`)
      return reply({ message: 'Сводка отправляется — через несколько секунд она будет в группе.' })
    }
    return reply({ error: 'Неизвестный шаг' }, 400)
  } catch (error) {
    console.error('Telegram: ошибка шага', action, error)
    return reply({ error: 'Не получилось из-за ошибки на сервере. Повторите.' }, 500)
  }
}
