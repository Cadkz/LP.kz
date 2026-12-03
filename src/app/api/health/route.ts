import { cms } from '@/lib/payload'

/** Проверка для мониторинга: сайт отвечает и база доступна (200), иначе 503. Без секретов. */
export async function GET() {
  try {
    const payload = await cms()
    await payload.count({ collection: 'users', overrideAccess: true })
    return Response.json({ ok: true, db: 'ok' })
  } catch {
    return Response.json({ ok: false, db: 'error' }, { status: 503 })
  }
}
