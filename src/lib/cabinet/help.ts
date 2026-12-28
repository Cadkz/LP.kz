import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'
import {
  type checkHelp,
  HELP_TOPICS,
  STUDENT_CONSENT_LABEL,
  STUDENT_CONSENT_VERSION,
} from '@/domain/student.mjs'
import type { Student } from '../../../payload-types'
import { saveCourseRequest } from '../courseRequest'
import { passToCrm } from '../crm/pass'
import { siteUrl } from '../seo'
import { ownOrder } from './orders'

/**
 * Обращение из кабинета — обычная заявка-вопрос: «Заявки», лид в Битрикс24, Telegram. Почты и ФИО
 * подставляет сервер из записи ученика — менеджер видит, кого связывать.
 */
export async function sendHelp(
  payload: Payload,
  student: Student,
  { topic, phone, message, order: orderId }: ReturnType<typeof checkHelp>['value'],
  clientHash: string,
) {
  const emails = (student.emails ?? []).map((row) => row.email)
  // Заказ — только свой: номер из адреса страницы сам по себе ничего не значит.
  const order = orderId
    ? await ownOrder(payload, { kind: 'email', email: student.email, emails }, orderId)
    : null
  const saved = await saveCourseRequest(
    payload,
    {
      idempotencyKey: randomUUID(),
      kind: 'question',
      course: null,
      launch: null,
      name: student.name,
      phone,
      email: student.email,
      company: '',
      seats: null,
      comment: [
        `Личный кабинет: ${HELP_TOPICS[topic]}.`,
        ...(order
          ? [
              `Заказ ${order.number}: ${order.courses.map((course) => [course.title, course.when].filter(Boolean).join(', ')).join('; ')}. ${order.stateLabel}.`,
              `Открыть заказ: ${siteUrl()}/admin/collections/orders/${order.id}`,
            ]
          : []),
        message,
        `Почты в кабинете: ${emails.join(', ')}`,
      ]
        .filter(Boolean)
        .join('\n'),
      page: '/cabinet/help',
      conversationId: null,
    },
    clientHash,
    {
      button: `Личный кабинет: ${HELP_TOPICS[topic]}`,
      consent: { version: STUDENT_CONSENT_VERSION, text: STUDENT_CONSENT_LABEL },
    },
  )
  if (saved === 'rate_limited' || saved === 'no_course') return null
  await passToCrm(payload, saved.idempotencyKey)
  return saved.number
}
