// @ts-check
// Анкета слушателя курса (18.12.2026): та же, что учебный центр рассылал Яндекс Формой
// (forms.yandex.ru/cloud/5ef8be6f58701d72d1d70f4c). По ней выписывают сертификат, она же — оценка
// курса и отзыв. Чистые функции: вопросы, варианты и проверка — одни и те же в браузере и на сервере.

import { isEmail, normalizeEmail } from './cabinet.mjs'
import { asObject, checkPhone, fullNameOk, hasControl, text } from './order.mjs'

/** Строка — не длиннее, абзац — не длиннее. */
const LINE_MAX = 200
const AREA_MAX = 3000

/** Вопросы с вариантами (2–6). У 5 и 6 есть «Другое» — своё поле рядом. */
export const SURVEY_CHOICES = /** @type {const} */ ({
  expectations: {
    title: 'Оправдал ли курс ваши ожидания в целом?',
    options: [
      'Да, оправдал полностью',
      'Скорее да, чем нет',
      'Скорее нет, чем да',
      'Не оправдал совсем',
    ],
  },
  novelty: {
    title: 'Узнали ли вы для себя что-то новое?',
    options: [
      'Да, для меня почти всё было новым',
      'Много узнал(а), но кое-что знал(а) и раньше',
      'В основном я всё это знал(а) и раньше',
      'Ничего нового не узнал(а)',
    ],
  },
  level: {
    title: 'Оцените уровень содержания курса для вас лично',
    options: [
      'Слишком прост',
      'Не очень сложен, но достаточно, чтобы было интересно учиться',
      'Довольно сложен, но вполне постижим',
      'Слишком сложен',
    ],
  },
  methods: {
    title: 'Предложенные в курсе методики и приёмы',
    options: [
      'Слишком сложны для меня, вряд ли я буду их применять',
      'Довольно сложны, но я попробую их на практике',
      'Непременно буду применять все',
      'Не стали для меня новостью, я именно так и работаю',
    ],
    other: 'methodsOther',
  },
  tests: {
    title: 'Контрольные работы были',
    options: [
      'Трудны, но интересны',
      'Неоправданно сложны в принципе',
      'Слишком просты',
      'Вполне доступны и в меру интересны',
    ],
    other: 'testsOther',
  },
})

/** Оценки от 1 до 5 — все обязательны. */
export const SURVEY_RATINGS = /** @type {const} */ ({
  rateTrainer: 'Работа преподавателя',
  rateOrganization: 'Организация курса',
  ratePlatform: 'Платформа для онлайн-обучения',
  rateManager: 'Работа менеджера учебного центра',
})

/** Вопросы с ответом своими словами (7–11), все по желанию. */
export const SURVEY_TEXTS = /** @type {const} */ ({
  skills: 'Какие навыки вы приобрели во время обучения на курсе?',
  prospects: 'Какие перспективы вы связываете с получением сертификата?',
  recommend: 'Стали бы вы рекомендовать курсы в «Лайн-Практик» коллегам? Почему?',
  programs: 'В каких CAD/BIM-программах вы работаете?',
  wishes:
    'Если бы у вас была возможность обучения и повышения квалификации по любым программам, какие бы вы выбрали?',
})

export const SURVEY_PUBLISH_LABEL =
  'Разрешаю поделиться моим отзывом на сайте учебного центра и в социальных сетях'
export const SURVEY_VIDEO_LABEL = 'Готов(а) оставить видео- или аудиоотзыв'

/** Шаги анкеты: какие поля проверять на каждом (как три страницы Яндекс Формы). */
export const SURVEY_STEPS = /** @type {const} */ ([
  [
    'name',
    'company',
    'companyAddress',
    'position',
    'phone',
    'email',
    ...Object.keys(SURVEY_CHOICES),
  ],
  [...Object.keys(SURVEY_TEXTS).slice(0, 3), ...Object.keys(SURVEY_RATINGS), 'programs', 'wishes'],
  ['review', 'publishOk', 'videoOk', 'socials'],
])

/** Абзацы — с переносами строк, без лишних пробелов. @param {unknown} value */
const area = (value) =>
  typeof value === 'string'
    ? value
        .replaceAll('\r\n', '\n')
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trim())
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
    : ''

/**
 * @param {Record<string, unknown>} input
 * @param {string} key
 * @param {Record<string, string>} errors
 * @param {{ required?: string, max?: number, long?: boolean }} [rules]
 */
function field(input, key, errors, { required, max = LINE_MAX, long = false } = {}) {
  const value = long ? area(input[key]) : text(input[key])
  if (!value && required) errors[key] = required
  else if (value.length > max) errors[key] = `Слишком длинно: не больше ${max} знаков`
  else if (hasControl(value.replaceAll('\n', ' '))) errors[key] = 'Уберите лишние символы'
  return value
}

/** Вариант ответа — только из списка; пусто — не ответил. */
function choice(/** @type {unknown} */ value, /** @type {readonly string[]} */ options) {
  const picked = text(value)
  return options.includes(picked) ? picked : ''
}

/**
 * Анкета целиком или до шага `step` (0, 1, 2): проверка перед «Далее» и перед отправкой.
 * @param {unknown} raw
 * @param {number} [step] последний проверяемый шаг; по умолчанию — все
 */
export function checkSurvey(raw, step = SURVEY_STEPS.length - 1) {
  const input = asObject(raw)
  /** @type {Record<string, string>} */
  const errors = {}
  const name = text(input.name)
  if (!fullNameOk(name)) errors.name = 'Напишите фамилию, имя и отчество полностью'
  const company = field(input, 'company', errors, { required: 'Напишите, где вы работаете' })
  const companyAddress = field(input, 'companyAddress', errors)
  const position = field(input, 'position', errors, { required: 'Напишите вашу должность' })
  const phone = checkPhone(input.phone, 'phone', errors)
  const email = normalizeEmail(input.email)
  if (!isEmail(email)) errors.email = 'Проверьте почту: нужен адрес вида name@mail.kz'
  const pick = (/** @type {keyof typeof SURVEY_CHOICES} */ key) =>
    choice(input[key], SURVEY_CHOICES[key].options)
  const methodsOther = field(input, 'methodsOther', errors)
  const testsOther = field(input, 'testsOther', errors)
  const say = (/** @type {keyof typeof SURVEY_TEXTS} */ key) =>
    field(input, key, errors, { max: AREA_MAX, long: true })
  const rate = (/** @type {keyof typeof SURVEY_RATINGS} */ key) => {
    const value = Number(input[key])
    if (Number.isInteger(value) && value >= 1 && value <= 5) return value
    errors[key] = 'Поставьте оценку от 1 до 5'
    return 0
  }
  const review = field(input, 'review', errors, {
    required: 'Напишите пару слов о курсе',
    max: AREA_MAX,
    long: true,
  })
  const socials = field(input, 'socials', errors, { max: 500 })
  const value = {
    name,
    company,
    companyAddress,
    position,
    phone,
    email,
    expectations: pick('expectations'),
    novelty: pick('novelty'),
    level: pick('level'),
    methods: pick('methods'),
    methodsOther,
    tests: pick('tests'),
    testsOther,
    skills: say('skills'),
    prospects: say('prospects'),
    recommend: say('recommend'),
    programs: say('programs'),
    wishes: say('wishes'),
    rateTrainer: rate('rateTrainer'),
    rateOrganization: rate('rateOrganization'),
    ratePlatform: rate('ratePlatform'),
    rateManager: rate('rateManager'),
    review,
    publishOk: input.publishOk === true,
    videoOk: input.videoOk === true,
    socials,
  }
  const asked = new Set(SURVEY_STEPS.slice(0, step + 1).flat())
  for (const key of Object.keys(errors)) if (!asked.has(key)) delete errors[key]
  return { errors, value }
}

/** «Иванова Айгуль Сериковна» → «Иванова А. С.» — подпись отзыва на сайте. @param {string} name */
export function reviewSignature(name) {
  const [last = '', ...rest] = text(name).split(' ')
  const initials = rest
    .map((word) => word[0]?.toUpperCase())
    .filter(Boolean)
    .map((letter) => `${letter}.`)
    .join(' ')
  return [last, initials].filter(Boolean).join(' ')
}
