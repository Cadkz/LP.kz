import config from '@payload-config'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import { NAME_COOKIE } from '@/domain/cabinetCode.mjs'
import { reply, sameOrigin } from '@/lib/adminApi'
import { endSession } from '@/lib/cabinet/login'
import { STUDENT_COOKIE } from '@/lib/cabinet/viewer'

/** Выйти из кабинета: вход удаляется и на сервере — старая cookie больше не подойдёт. */
export async function POST(request: Request) {
  if (!sameOrigin(request))
    return reply({ error: 'Не получилось. Обновите страницу и попробуйте ещё раз.' }, 400)
  const jar = await cookies()
  const token = jar.get(STUDENT_COOKIE)?.value
  if (token) await endSession(await getPayload({ config }), token)
  jar.delete(STUDENT_COOKIE)
  jar.delete(NAME_COOKIE)
  return reply({ ok: true })
}
