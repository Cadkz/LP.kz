import { adminRequest, reply } from '@/lib/adminApi'
import { readScheduleNow } from '@/lib/schedule'

export const maxDuration = 60

/** Кнопка «Прочитать сейчас» на странице «Расписание курсов» (администратор и редактор). */
export async function POST(request: Request) {
  const checked = await adminRequest(request, 1000, ['admin', 'editor'])
  if ('error' in checked) return checked.error
  const state = await readScheduleNow(checked.payload, 'button')
  if (state.error) return reply({ error: `Таблица не прочиталась: ${state.error}` }, 502)
  const r = state.report
  return reply({
    message: r
      ? `Таблица прочитана: запусков ${state.rows}. Новых ${r.created}, обновлено ${r.updated}, скрыто (нет в таблице) ${r.missing}.`
      : `Таблица прочитана: запусков ${state.rows}.`,
  })
}
