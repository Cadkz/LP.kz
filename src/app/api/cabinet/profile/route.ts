import { after } from 'next/server'
import type { Payload } from 'payload'
import { isEmail, normalizeEmail } from '@/domain/cabinet.mjs'
import { readCode, SESSION_TTL_MS } from '@/domain/cabinetCode.mjs'
import { astanaToday } from '@/domain/courseSchedule.mjs'
import {
  checkHelp,
  checkPassword,
  checkProfile,
  checkStudentName,
  STUDENT_EMAILS_MAX,
} from '@/domain/student.mjs'
import { reply } from '@/lib/adminApi'
import { confirmName } from '@/lib/cabinet/data'
import { sendHelp } from '@/lib/cabinet/help'
import { codeFits, requestCode } from '@/lib/cabinet/login'
import { currentPasswordFits, setPassword } from '@/lib/cabinet/password'
import { cabinetRequest } from '@/lib/cabinet/request'
import { linkEmail, saveProfile } from '@/lib/cabinet/students'
import { getViewer, sessionCookie, showsTestCode } from '@/lib/cabinet/viewer'
import { mailConfigured } from '@/lib/mail'
import type { Student } from '../../../../../payload-types'

type Action = {
  payload: Payload
  data: Record<string, unknown>
  hash: string
  student: Student
}

const invalid = (errors: Record<string, string>) => reply({ error: 'Проверьте поля', errors }, 422)
const failed = (errors: Record<string, string>) => Object.keys(errors).length > 0

async function profile({ payload, data, student }: Action) {
  const { errors, value } = checkProfile(data, astanaToday())
  if (failed(errors)) return invalid(errors)
  await saveProfile(payload, student, value)
  return reply({ ok: true })
}

const LINK_ERRORS = {
  limit: `В кабинете уже ${STUDENT_EMAILS_MAX} почт. Напишите нам, поможем.`,
  taken: 'У этой почты уже есть другой кабинет. Напишите нам — объединим.',
}

/** Вторая почта, шаг 1: код на неё — теми же пределами, что и вход. */
async function emailSend({ payload, data, hash, student }: Action) {
  const email = normalizeEmail(data.email)
  if (!isEmail(email))
    return reply({ error: 'Проверьте почту: нужен адрес вида name@mail.kz' }, 400)
  if (student.emails?.some((row) => row.email === email))
    return reply({ error: 'Эта почта уже есть в вашем кабинете.' }, 400)
  const testing = await showsTestCode()
  if (!mailConfigured() && !testing)
    return reply({ error: 'Письма сейчас не отправляются. Позвоните нам.' }, 503)
  const result = await requestCode(payload, email, hash, 'email')
  if (result.status === 'limit' || result.status === 'busy')
    return reply({ error: 'Слишком много писем с кодом. Попробуйте через час.' }, 429)
  if (result.status !== 'ok') return reply({ ok: true })
  if (mailConfigured())
    after(() =>
      result
        .deliver()
        .catch((error) => console.error('Личный кабинет: письмо с кодом не ушло', error)),
    )
  return reply({ ok: true, ...(testing ? { testCode: result.code } : {}) })
}

/** Шаг 2: код подошёл — почта его, курсы с неё появляются в кабинете. */
async function emailAdd({ payload, data, student }: Action) {
  const code = readCode(data.code)
  if (!code) return reply({ error: 'В коде 6 цифр.' }, 400)
  const email = normalizeEmail(data.email)
  if (!isEmail(email) || !(await codeFits(payload, email, code)))
    return reply({ error: 'Код не подошёл или его срок вышел. Запросите новый.' }, 400)
  const result = await linkEmail(payload, student, email)
  return result === 'ok' ? reply({ ok: true }) : reply({ error: LINK_ERRORS[result] }, 409)
}

/**
 * Сменить пароль: нужен нынешний (если он был). Прежние входы, в том числе на чужих компьютерах,
 * закрываются; этот — продолжается с новым ключом.
 */
async function password({ payload, data, student }: Action, email: string) {
  const errors: Record<string, string> = {}
  const next = checkPassword(data.password, email, errors)
  const current = typeof data.current === 'string' ? data.current : ''
  if (!(await currentPasswordFits(payload, student, current)))
    errors.current = 'Нынешний пароль не подошёл'
  if (failed(errors)) return invalid(errors)
  const token = await setPassword(payload, student, next, email)
  const response = reply({ ok: true })
  response.headers.append('Set-Cookie', sessionCookie(token, SESSION_TTL_MS / 1000))
  return response
}

async function help({ payload, data, hash, student }: Action) {
  const { errors, value } = checkHelp(data)
  if (failed(errors)) return invalid(errors)
  const number = await sendHelp(payload, student, value, hash)
  return number
    ? reply({ ok: true, number })
    : reply({ error: 'За последний час уже было много обращений. Позвоните нам.' }, 429)
}

const ACTIONS: Record<string, (action: Action) => Promise<Response>> = {
  profile,
  'email-send': emailSend,
  'email-add': emailAdd,
  help,
}

/** Действия ученика: профиль, вторая почта, обращение, ФИО для сертификата. В просмотре закрыты. */
export async function POST(request: Request) {
  const checked = await cabinetRequest(request)
  if ('error' in checked) return checked.error
  const viewer = await getViewer()
  if (viewer?.preview) return reply({ error: 'В просмотре ничего изменить нельзя.' }, 403)
  if (!viewer?.student)
    return reply({ error: 'Вход закончился. Обновите страницу и войдите ещё раз.' }, 401)
  const { data, payload } = checked
  if (data.action === 'certificate-name') {
    const errors: Record<string, string> = {}
    const name = checkStudentName(data.name, errors)
    if (failed(errors)) return invalid(errors)
    return (await confirmName(payload, viewer.subject, Number(data.member), name))
      ? reply({ ok: true })
      : reply({ error: 'Сертификат уже выдан или курс закрыт. Напишите нам, исправим.' }, 409)
  }
  if (data.action === 'password' && viewer.subject.kind === 'email')
    return password({ ...checked, student: viewer.student }, viewer.subject.email)
  const action =
    typeof data.action === 'string' && Object.hasOwn(ACTIONS, data.action)
      ? ACTIONS[data.action]
      : undefined
  if (!action) return reply({ error: 'Некорректный запрос' }, 400)
  return action({ ...checked, student: viewer.student })
}
