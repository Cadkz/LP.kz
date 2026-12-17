import config from '@payload-config'
import { getPayload, type Payload } from 'payload'
import { normalizeEmail } from '@/domain/cabinet.mjs'
import {
  cabinetStaff,
  PREVIEW_COOKIE,
  PREVIEW_TTL_S,
  previewValue,
  type Subject,
  secureCookie,
} from '@/lib/cabinet/viewer'

const go = (path: string, cookie?: string) =>
  new Response(null, {
    status: 303,
    headers: {
      Location: path,
      'Cache-Control': 'no-store',
      ...(cookie ? { 'Set-Cookie': cookie } : {}),
    },
  })

const cookie = (value: string, age: number) =>
  `${PREVIEW_COOKIE}=${value}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Lax${secureCookie() ? '; Secure' : ''}`

/** Чей кабинет открыть: ученик группы, почта или пример. */
async function findSubject(payload: Payload, query: URLSearchParams): Promise<Subject | null> {
  if (query.has('example')) return { kind: 'example', empty: query.get('example') === 'empty' }
  const email = normalizeEmail(query.get('email'))
  if (email) return { kind: 'email', email, emails: [email] }
  const id = Number(query.get('member'))
  if (!Number.isSafeInteger(id) || id <= 0) return null
  const member = await payload.findByID({
    collection: 'group-members',
    id,
    disableErrors: true,
    overrideAccess: true,
    depth: 0,
  })
  if (!member) return null
  return member.email
    ? { kind: 'email', email: member.email, emails: [member.email] }
    : { kind: 'member', id }
}

/**
 * «Посмотреть как ученик»: сотрудник открывает кабинет ученика без входа по почте. Работает и при
 * выключенном кабинете. Ничего не меняет: ставит на 2 часа cookie просмотра, которая действует
 * только вместе со входом в админку.
 */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams
  if (query.has('end')) return go('/admin/globals/cabinet-settings', cookie('', 0))
  const payload = await getPayload({ config })
  if (!(await cabinetStaff(payload, request.headers))) return go('/admin/login')
  // Проверка входа и регистрации: просмотр чужого кабинета снимаем, дальше — как обычный человек.
  if (query.has('test')) return go('/cabinet', cookie('', 0))
  const subject = await findSubject(payload, query)
  if (!subject) return new Response('Ученик не найден', { status: 404 })
  return go('/cabinet', cookie(previewValue(subject), PREVIEW_TTL_S))
}
