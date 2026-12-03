import { adminRequest, reply } from '@/lib/adminApi'
import { checkOldAddresses } from '@/lib/oldAddresses'

export const maxDuration = 60

/** Кнопка «Проверить старые адреса» на странице «Старые адреса» (администратор и редактор). */
export async function POST(request: Request) {
  const checked = await adminRequest(request, 1000, ['admin', 'editor'])
  if ('error' in checked) return checked.error
  try {
    const state = await checkOldAddresses(checked.payload)
    const general = state.rows.filter((row) => row.how === 'rule').length
    return reply({
      message:
        `Проверено адресов: ${state.rows.length}, на общие страницы ведут ${general}. ${state.note ?? ''}`.trim(),
    })
  } catch (error) {
    console.error('Проверка старых адресов:', error)
    return reply(
      { error: error instanceof Error ? error.message : 'Не получилось. Повторите.' },
      502,
    )
  }
}
