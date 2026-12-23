import { adminRequest, reply } from '@/lib/adminApi'
import {
  type Bitrix24Reply,
  checkBitrix24,
  readDealStages,
  readLeadFields,
  retryDue,
  runOpenings,
  sendTestLead,
  sendTestMail,
} from '@/lib/bitrix24Run'
import { sendTestDeal } from '@/lib/bitrix24TestDeal'

export const maxDuration = 60

const MAX_BODY = 1000

function send(result: Bitrix24Reply) {
  if (!result.ok) return reply({ error: result.error }, result.status)
  return reply(result)
}

/**
 * Страница «Битрикс24 и заявки» в админке: проверка связи, тестовый лид и сделка, тестовое письмо, поля лида,
 * повтор очереди (только администратор); проверка открытия записи — и редактор (Антон).
 */
export async function POST(request: Request) {
  const checked = await adminRequest(request, MAX_BODY, ['admin', 'editor'])
  if ('error' in checked) return checked.error
  const { payload, data, user } = checked
  if (data.action !== 'openings' && user.role !== 'admin')
    return reply({ error: 'Эта кнопка — только для администратора.' }, 403)
  try {
    switch (data.action) {
      case 'check':
        return send(await checkBitrix24())
      case 'testLead':
        return send(await sendTestLead())
      case 'testDeal':
        return send(await sendTestDeal())
      case 'testMail':
        if (!user.email) return reply({ error: 'У вашей учётной записи нет почты.' }, 400)
        return send(await sendTestMail(user.email))
      case 'fields':
        return send(await readLeadFields())
      case 'stages':
        return send(await readDealStages())
      case 'retry':
        return send(await retryDue(payload))
      case 'openings':
        return send(await runOpenings(payload))
      default:
        return reply({ error: 'Неизвестный шаг' }, 400)
    }
  } catch (error) {
    console.error('Битрикс24: ошибка шага', data.action, error)
    return reply({ error: 'Не получилось из-за ошибки на сервере. Повторите.' }, 500)
  }
}
