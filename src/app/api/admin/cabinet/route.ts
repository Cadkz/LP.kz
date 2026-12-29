import { adminRequest, reply } from '@/lib/adminApi'
import { groupRows, launchGroup } from '@/lib/cabinet/admin'

/** Блоки админки «Личный кабинет»: ученики группы и группа запуска. Администратору и редактору. */
export async function POST(request: Request) {
  const checked = await adminRequest(request, 500, ['admin', 'editor'])
  if ('error' in checked) return checked.error
  const { payload, data } = checked
  const id = Number(data.id)
  if (!Number.isSafeInteger(id) || id <= 0) return reply({ error: 'Некорректный запрос' }, 400)
  try {
    if (data.action === 'members') {
      const members = await groupRows(payload, id)
      return members ? reply({ members }) : reply({ error: 'Группа не найдена.' }, 404)
    }
    if (data.action === 'launch') return reply({ group: await launchGroup(payload, id, false) })
    if (data.action === 'create-group') {
      const group = await launchGroup(payload, id, true)
      return group ? reply({ group }) : reply({ error: 'Группа не найдена.' }, 404)
    }
    return reply({ error: 'Неизвестный шаг' }, 400)
  } catch (error) {
    console.error('Личный кабинет, админка:', data.action, error)
    return reply({ error: 'Не получилось из-за ошибки на сервере. Обновите страницу.' }, 500)
  }
}
