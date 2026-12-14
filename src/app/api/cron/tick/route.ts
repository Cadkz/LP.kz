import config from '@payload-config'
import { getPayload } from 'payload'
import { runTick } from '@/lib/sales/tick'

export const maxDuration = 60

/**
 * Планировщик продаж (GROWTH, 14.12.2026): брошенные корзины, неоплаченные заказы, напоминания о
 * старте, утренняя сводка в 8:00, досылка Битрикс24. Вызывают: Vercel раз в сутки (vercel.json,
 * заголовок Authorization: Bearer <CRON_SECRET>) и внешний сервис раз в 10 минут — по адресу
 * /api/cron/tick?key=<CRON_SECRET> (бесплатный тариф Vercel чаще раза в сутки не умеет).
 * Без секрета на сервере или с чужим — отказ.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET?.trim()
  if (!secret) return Response.json({ error: 'CRON_SECRET не задан' }, { status: 503 })
  const key = new URL(request.url).searchParams.get('key')
  if (request.headers.get('authorization') !== `Bearer ${secret}` && key !== secret)
    return Response.json({ error: 'Нет доступа' }, { status: 401 })
  const payload = await getPayload({ config })
  const report = await runTick(payload)
  return Response.json(report, { headers: { 'Cache-Control': 'no-store' } })
}
