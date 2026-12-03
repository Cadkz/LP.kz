// Номера телефонов Казахстана для показа на сайте.

/**
 * Мобильный номер для показа: «+7 (701) 550-18-93» (у городских код города длиннее — у них своя подпись в настройках). Не казахстанский номер из 11 цифр — «+цифры».
 * @param {string} value номер в любом виде
 */
export function phoneLabel(value) {
  const digits = String(value ?? '').replace(/\D/g, '')
  const m = /^[78](\d{3})(\d{3})(\d{2})(\d{2})$/.exec(digits)
  return m ? `+7 (${m[1]}) ${m[2]}-${m[3]}-${m[4]}` : digits ? `+${digits}` : ''
}

/**
 * Мобильный номер Казахстана: код оператора 70x, 74x–77x (городские — 71x, 72x).
 * @param {string} value
 */
export function isMobilePhone(value) {
  return /^7[04567]/.test(
    String(value ?? '')
      .replace(/\D/g, '')
      .slice(1),
  )
}

/**
 * Телефон из формы заявки в виде «+77011234567» (как на cad.kz): казахстанский номер из 10–11
 * цифр (8…, 7…, без кода) или международный с «+». Иначе null.
 * @param {unknown} value
 */
export function normalizePhone(value) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!/^[+\d\s().-]+$/.test(text)) return null
  const digits = text.replace(/\D/g, '')
  if (text.startsWith('+')) {
    if (digits.length < 10 || digits.length > 15) return null
    if (digits.startsWith('7') && digits.length !== 11) return null
    return `+${digits}`
  }
  if (digits.length === 11 && (digits.startsWith('8') || digits.startsWith('7')))
    return `+7${digits.slice(1)}`
  if (digits.length === 10) return `+7${digits}`
  return null
}
