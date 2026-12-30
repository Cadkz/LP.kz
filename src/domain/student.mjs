// @ts-check
// Ученик личного кабинета (17.12.2026): регистрация для всех, профиль, несколько почт у одного
// человека. Чистые функции: проверка полей и текст согласия — в одном месте, тесты рядом.

import { asObject, checkPhone, fullNameOk, hasControl, text } from './order.mjs'

/** Почт у одного ученика: своя, рабочая, старая. Больше — уже не про одного человека. */
export const STUDENT_EMAILS_MAX = 5

/** Версия текста согласия. Текст меняется (ответ юриста, переезд базы) — меняется и версия. */
export const STUDENT_CONSENT_VERSION = 'lp-student-2026-12-18-draft'
export const STUDENT_CONSENT_LABEL =
  'Даю согласие на обработку моих персональных данных для личного кабинета и обучения.'
export const STUDENT_NEWS_LABEL = 'Хочу получать письма о новых курсах и скидках (по желанию).'

/**
 * Что входит в согласие — закон РК № 94-V, статья 8, пункт 4. ЧЕРНОВИК до ответа юриста
 * (OPEN-QUESTIONS, № 31).
 * @param {{ name: string, bin: string }} center
 */
export const studentConsentPoints = ({ name, bin }) => [
  `Кому: ${name || 'учебный центр «Лайн-Практик»'}${bin ? `, БИН ${bin}` : ''}.`,
  'Какие данные: фамилия, имя, отчество, почта; телефон, город и дата рождения — если вы их указали; ваши курсы, заказы и сертификаты.',
  'Зачем: вход в личный кабинет, занятия, записи уроков, заказы и сертификаты.',
  'Срок: пока у вас есть личный кабинет или пока вы не отзовёте согласие.',
  'Другим компаниям данные передаём только для работы кабинета: почта, видеосвязь, учёт заявок.',
  'В открытом доступе ваши данные не публикуем.',
  'Отозвать согласие можно в любой момент: «Профиль» → «Удалить мои данные».',
]

/** ФИО для сравнения: регистр, «ё» и лишние пробелы не важны. @param {unknown} value */
export const personKey = (value) => text(value).toLowerCase().replaceAll('ё', 'е')

/** Место в заказе без имени (src/lib/cabinet/enroll.ts). @param {string} name */
export const namelessSeat = (name) => /\(не указан\)$/.test(name)

/**
 * Дата рождения по желанию: пусто — можно.
 * @param {unknown} value ГГГГ-ММ-ДД
 * @param {string} today ГГГГ-ММ-ДД
 * @param {Record<string, string>} errors
 */
function checkBirthday(value, today, errors) {
  const day = text(value)
  if (!day) return null
  const date = new Date(`${day}T12:00:00.000Z`)
  const real =
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === day
  if (real && day >= '1920-01-01' && day < today) return day
  errors.birthday = 'Проверьте дату рождения или оставьте поле пустым'
  return null
}

/** @param {unknown} value @param {Record<string, string>} errors */
export function checkStudentName(value, errors) {
  const name = text(value)
  if (!fullNameOk(name)) errors.name = 'Напишите фамилию и имя полностью'
  return name
}

/** Пароль кабинета (18.12.2026): не короче 8 знаков — без требований к цифрам и регистру. */
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128
/** Самые частые пароли — их подбирают первыми. */
const WEAK = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '87654321',
  '11111111',
  '00000000',
  'password',
  'qwertyui',
  'qwerty123',
  'qwerty12',
  '1q2w3e4r',
  'йцукенгш',
  'пароль123',
])

/**
 * Пароль: пробелы по краям — не ошибка, а часть пароля (их не обрезаем).
 * @param {unknown} value
 * @param {string} email
 * @param {Record<string, string>} errors
 * @param {string} [key] имя поля для ошибки
 */
export function checkPassword(value, email, errors, key = 'password') {
  const password = typeof value === 'string' ? value : ''
  if (password.length < PASSWORD_MIN) errors[key] = `Пароль — не короче ${PASSWORD_MIN} знаков`
  else if (password.length > PASSWORD_MAX) errors[key] = `Не длиннее ${PASSWORD_MAX} знаков`
  else if (hasControl(password)) errors[key] = 'В пароле есть недопустимые знаки'
  else if (WEAK.has(password.toLowerCase()) || /^(.)\1+$/.test(password))
    errors[key] = 'Такой пароль легко подобрать. Придумайте другой'
  else if (password.toLowerCase() === email.toLowerCase() || password === email.split('@')[0])
    errors[key] = 'Пароль не должен совпадать с почтой'
  return password
}

/**
 * Регистрация: ФИО, пароль и согласие. Новости — только если человек сам поставил галочку.
 * @param {unknown} raw
 * @param {string} email
 */
export function checkSignup(raw, email) {
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  const name = checkStudentName(input.name, errors)
  const password = checkPassword(input.password, email, errors)
  if (input.consent !== true)
    errors.consent = 'Отметьте согласие на обработку данных — без него кабинет не открыть'
  return { errors, value: { name, password, news: input.news === true } }
}

/** Отчество: «Сергеевич», «Сериковна», «Қуанышұлы», «Ерланкызы». */
const PATRONYMIC = /(?:вич|вна|ична|[уұ]лы|[кқ]ызы)$/iu
/** Окончания фамилий. «Марина» и «Константин» оканчиваются так же — их узнаём по списку. */
const SURNAME =
  /(?:[оеё]в|[оеё]ва|[иы]н|[иы]на|ский|цкий|ская|цкая|ской|енко|[уюя]к|чук|[иы]х|[дклнрст]ян|швили|дзе|ov|ova|ev|eva)$|^(?:ким|пак|цой|тен|ли|хван|югай|огай)$/iu
const NAMES_LIKE_SURNAMES = new Set(
  (
    'марина ирина арина карина сабина алина полина галина нина дина регина кристина екатерина ' +
    'катерина валентина ангелина зарина мадина альбина эвелина василина антонина фаина амина ' +
    'самина эльвина жасмина рина лина инна мартина константин валентин мартин августин ян ' +
    'севастьян себастьян демьян лукьян касьян емельян алтын амин ясин ева лева лёва'
  ).split(' '),
)
/** @param {string} word */
const isSurname = (word) => SURNAME.test(word) && !NAMES_LIKE_SURNAMES.has(word.toLowerCase())

/**
 * Имя из ФИО. Просим «Фамилия Имя Отчество», но пишут и «Сергей Пестриков» — тогда вторым словом стоит
 * фамилия (владелец, 29.12.2026: в шапке стояла она). Порядок узнаём по отчеству и окончаниям; не
 * поняли — второе слово, как просит форма.
 * @param {string[]} words
 */
function nameWord(words) {
  const [first = '', second = '', third = ''] = words
  if (!second) return first
  if (third && PATRONYMIC.test(third)) return second
  if (PATRONYMIC.test(second)) return first
  return isSurname(second) && !isSurname(first) ? first : second
}

/**
 * Как обращаться в шапке: одно слово — его, иначе имя из ФИО.
 * @param {unknown} fullName
 */
export function firstName(fullName) {
  const name = nameWord(text(fullName).split(/\s+/).filter(Boolean))
  return name.length > 20 ? `${name.slice(0, 19)}…` : name
}

/**
 * Профиль: обязательны только фамилия и имя.
 * @param {unknown} raw
 * @param {string} today
 */
export function checkProfile(raw, today) {
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  const name = checkStudentName(input.name, errors)
  const phone = text(input.phone) ? checkPhone(input.phone, 'phone', errors) : ''
  const city = text(input.city)
  if (city.length > 100 || hasControl(city)) errors.city = 'Не длиннее 100 символов'
  const birthday = checkBirthday(input.birthday, today, errors)
  return { errors, value: { name, phone, city, birthday, news: input.news === true } }
}

/** Обращение из кабинета: тема — для менеджера. */
export const HELP_TOPICS = /** @type {const} */ ({
  find: 'Не вижу свой курс',
  transfer: 'Перенести на другую дату',
  refund: 'Отказаться от курса',
  certificate: 'Ошибка в сертификате',
  delete: 'Удалить мои данные',
  other: 'Другой вопрос',
})
/** @typedef {keyof typeof HELP_TOPICS} HelpTopic */

/** @param {unknown} value @returns {HelpTopic} */
export const helpTopic = (value) =>
  typeof value === 'string' && Object.hasOwn(HELP_TOPICS, value)
    ? /** @type {HelpTopic} */ (value)
    : 'other'

const HELP_MAX = 700
/** Причину отказа и удаления данных можно не писать. */
const NO_MESSAGE = new Set(['delete', 'refund'])

/** Просьба о заказе: перенести или отказаться. Решает менеджер. @param {HelpTopic} topic */
export const aboutOrder = (topic) => topic === 'transfer' || topic === 'refund'

/**
 * @param {unknown} raw
 */
export function checkHelp(raw) {
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  const topic = helpTopic(input.topic)
  const phone = checkPhone(input.phone, 'phone', errors)
  const message =
    typeof input.message === 'string' ? input.message.replace(/\r\n?/g, '\n').trim() : ''
  if (message.length > HELP_MAX || hasControl(message))
    errors.message = `Не длиннее ${HELP_MAX} символов`
  else if (!NO_MESSAGE.has(topic) && message.length < 5)
    errors.message = 'Напишите хотя бы пару слов'
  const order = aboutOrder(topic) ? Number(input.order) || 0 : 0
  return { errors, value: { topic, phone, message, order } }
}
