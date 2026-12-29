export type CabinetReply = {
  error?: string
  errors?: Record<string, string>
  testCode?: string
  number?: string
}

/** Запрос формы кабинета. Не вышло — в ответе всегда есть понятная ошибка. */
export async function cabinetCall(
  path: 'login' | 'signup' | 'profile' | 'avatar',
  body: Record<string, unknown>,
): Promise<CabinetReply> {
  try {
    const response = await fetch(`/api/cabinet/${path}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = (await response.json().catch(() => ({}))) as CabinetReply
    if (response.ok) return data
    return { ...data, error: data.error ?? 'Не получилось. Попробуйте ещё раз.' }
  } catch {
    return { error: 'Нет связи с сайтом. Проверьте интернет и попробуйте ещё раз.' }
  }
}
