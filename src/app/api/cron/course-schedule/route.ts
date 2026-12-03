import config from '@payload-config'
import { getPayload } from 'payload'
import { checkOpenings, openingText } from '@/lib/courseOpening'
import { readScheduleNow } from '@/lib/schedule'

export const maxDuration = 60

/**
 * Чтение таблицы «Расписание курсов» раз в сутки (Vercel Cron, vercel.json: 21:37 UTC = 02:37 по
 * Астане, как на cad.kz), затем проверка подписок резерва: у кого открылась запись — письмо и дело
 * менеджеру (src/lib/courseOpening.ts). Vercel присылает Authorization: Bearer <CRON_SECRET>; без секрета на
 * сервере или с чужим — отказ, читать таблицу по чужому запросу сайт не будет.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return Response.json({ error: 'CRON_SECRET не задан' }, { status: 503 })
  if (request.headers.get('authorization') !== `Bearer ${secret}`)
    return Response.json({ error: 'Нет доступа' }, { status: 401 })
  const payload = await getPayload({ config })
  const state = await readScheduleNow(payload, 'cron')
  if (state.error) console.error('Расписание курсов по расписанию:', state.error)
  let openings = ''
  try {
    openings = openingText(await checkOpenings(payload))
  } catch (error) {
    console.error('Подписки на открытие записи по расписанию:', error)
    openings = 'ошибка проверки подписок'
  }
  return Response.json(
    { fetchedAt: state.fetchedAt, rows: state.rows, error: state.error, openings },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
