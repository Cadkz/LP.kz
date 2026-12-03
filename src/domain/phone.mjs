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
