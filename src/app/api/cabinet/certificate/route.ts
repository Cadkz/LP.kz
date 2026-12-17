import config from '@payload-config'
import { getPayload } from 'payload'
import { certificateBody } from '@/lib/cabinet/certificateFile'
import { findCertificate, findPastCertificate } from '@/lib/cabinet/data'
import { getViewer } from '@/lib/cabinet/viewer'

const plain = (text: string, status: number) =>
  new Response(text, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  })

/**
 * Сертификат ученика (PDF). Номер в адресе — запись ученика в группе; отдаём, только если она его
 * собственная и доступ не закрыт. Чужой, выдуманный и незагруженный отвечают одинаково.
 */
export async function GET(request: Request) {
  const viewer = await getViewer()
  if (!viewer) return plain('Войдите в личный кабинет и откройте сертификат ещё раз.', 401)
  const query = new URL(request.url).searchParams
  const id = Number(query.get('id'))
  const past = query.get('past')
  const payload = await getPayload({ config })
  const found = past
    ? await findPastCertificate(payload, viewer.student, past)
    : Number.isSafeInteger(id) && id > 0
      ? await findCertificate(payload, viewer.subject, id)
      : null
  if (!found) return plain('Сертификат не найден.', 404)
  const body = await certificateBody(payload, found.file)
  if (!body) {
    console.error('Личный кабинет: файл сертификата не прочитан', found.file.id)
    return plain('Не получилось открыть файл. Попробуйте позже или позвоните нам.', 502)
  }
  return new Response(body, {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="certificate.pdf"; filename*=UTF-8''${encodeURIComponent(`Сертификат — ${found.course}.pdf`)}`,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}
