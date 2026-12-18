import { checkSignup } from '@/domain/student.mjs'
import { reply } from '@/lib/adminApi'
import { cabinetRequest } from '@/lib/cabinet/request'
import { registerStudent } from '@/lib/cabinet/students'
import { getNewcomer, getViewer } from '@/lib/cabinet/viewer'

/** Регистрация: почта уже подтверждена кодом (вход есть), остаются ФИО, пароль и согласие. */
export async function POST(request: Request) {
  const checked = await cabinetRequest(request)
  if ('error' in checked) return checked.error
  const email = await getNewcomer()
  if (!email)
    return (await getViewer())
      ? reply({ ok: true })
      : reply({ error: 'Вход закончился. Обновите страницу и войдите ещё раз.' }, 401)
  const { errors, value } = checkSignup(checked.data, email)
  if (Object.keys(errors).length) return reply({ error: 'Проверьте поля', errors }, 422)
  await registerStudent(checked.payload, email, value)
  return reply({ ok: true })
}
