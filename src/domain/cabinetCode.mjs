// @ts-check
// Вход в личный кабинет (этап 8): с 18.12.2026 — почта и пароль; код из письма — для регистрации,
// «Забыли пароль?» и второй почты. Пределы и проверка ввода. Сами коды, пароли и входы —
// src/lib/cabinet/login.ts и password.ts.

/** Код живёт 10 минут (владелец, 16.12.2026). */
export const CODE_TTL_MS = 10 * 60_000
/** Неверных попыток на один код. */
export const CODE_ATTEMPTS = 5
/** Новый код на ту же почту — не раньше чем через минуту. */
export const CODE_PAUSE_MS = 60_000
/** Писем на одну почту за час: с одного адреса сети и всего. */
export const CODES_PER_HOUR = 5
export const CODES_PER_HOUR_TOTAL = 10
/** Писем с одного адреса сети за час (в офисе заказчика могут входить несколько человек). */
export const CODES_PER_HOUR_IP = 30
/**
 * Регистрация открыта всем (17.12.2026), письмо уходит на любую почту. Чтобы с нашего адреса не
 * рассылали спам чужим людям, у незнакомых сайту почт свои пределы за час: с одного адреса сети и
 * на весь сайт. Учеников и покупателей они не касаются.
 */
export const NEWCOMERS_PER_HOUR_IP = 10
export const NEWCOMERS_PER_HOUR = 100
/** Вход помнится 30 дней: взрослым ученикам незачем каждый раз искать письмо. */
export const SESSION_TTL_MS = 30 * 24 * 3600_000
/**
 * Столько устройств с открытым кабинетом у одного ученика (владелец, 23.12.2026): чтобы курсом не
 * делились. Вошёл на третьем — закрывается самый давний вход.
 */
export const DEVICES_MAX = 2

/**
 * Неверный пароль: после 10 ошибок на одну почту за 15 минут вход по паролю для неё закрыт до конца
 * этих 15 минут (подбор пароля). С одного адреса сети — до 50 ошибок: в офисе входят несколько
 * человек. Владельцу почты это не мешает: «Забыли пароль?» — код на почту — работает.
 */
export const PASSWORD_FAILS = 10
export const PASSWORD_FAILS_IP = 50
export const PASSWORD_FAILS_WINDOW_MS = 15 * 60_000

/** Cookie с именем вошедшего для шапки (src/lib/studentName.ts) — только подпись, не вход. */
export const NAME_COOKIE = 'lp-student-name'

/** Код из поля: люди вставляют его с пробелом или дефисом посередине. @param {unknown} value */
export function readCode(value) {
  const text = typeof value === 'string' ? value.replace(/[\s-]/g, '') : ''
  return /^\d{6}$/.test(text) ? text : null
}

/** Зачем код: регистрация, новый пароль, вторая почта в профиле. */
const PURPOSES = {
  signup: { subject: 'код для регистрации в личном кабинете', line: 'Код для регистрации' },
  reset: { subject: 'код для нового пароля', line: 'Код, чтобы задать новый пароль' },
  email: { subject: 'код для подтверждения почты', line: 'Код, чтобы подтвердить почту' },
}
/** @typedef {keyof typeof PURPOSES} CodePurpose */

/** @param {unknown} value @returns {CodePurpose} */
export const codePurpose = (value) => (value === 'reset' || value === 'email' ? value : 'signup')

/**
 * Письмо с кодом. Код — в теме: его видно в уведомлении на телефоне.
 * @param {string} code
 * @param {CodePurpose} [purpose]
 */
export function codeLetter(code, purpose = 'signup') {
  const words = PURPOSES[purpose]
  return {
    subject: `${code} — ${words.subject}`,
    text: [
      'Здравствуйте!',
      '',
      `${words.line} в личном кабинете учебного центра «Лайн-Практик»: ${code}`,
      '',
      'Впишите его на сайте. Код действует 10 минут.',
      'Никому его не сообщайте: сотрудники центра код не спрашивают.',
      '',
      'Если вы не входили в кабинет, просто удалите это письмо.',
      '',
      'Учебный центр «Лайн-Практик», l-p.kz',
    ].join('\n'),
  }
}
