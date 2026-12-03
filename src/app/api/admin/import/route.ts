import { adminRequest, reply } from '@/lib/adminApi'
import { runImportStep, STEPS, type Step } from '@/lib/legacyImport'

export const maxDuration = 60

/**
 * Шаг переноса со старого l-p.kz (кнопка на странице «Перенос со старого сайта»). Только
 * администратор: перенос заменяет тексты. POST { step, offset } → { message, next, errors }.
 */
export async function POST(request: Request) {
  const checked = await adminRequest(request, 1000, ['admin'])
  if ('error' in checked) return checked.error
  const { payload, data } = checked
  const step = STEPS.find((name) => name === data.step) as Step | undefined
  const offset = Number(data.offset ?? 0)
  if (!step || !Number.isSafeInteger(offset) || offset < 0)
    return reply({ error: 'Некорректный шаг переноса' }, 400)
  try {
    return reply(await runImportStep(payload, step, offset))
  } catch (error) {
    const message = error instanceof Error ? error.message : 'ошибка'
    return reply({ error: `Шаг не выполнился: ${message}. Нажмите «Продолжить».` }, 502)
  }
}
