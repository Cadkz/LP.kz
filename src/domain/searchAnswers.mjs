// @ts-check
// Короткие ответы в поиске (аудит 25.12.2026, № 10): «очно», «сертификат», «рассрочка» и профессия —
// раньше поиск по ним был пуст. С 28.12.2026 (№ 29) — ещё «возврат», «адрес», «телефон», «цена», «скидка»,
// «договор», «лицензия» и «вечером»: только то, что уже написано на сайте, числа — из настроек и
// расписания. Проверяют tests/professions.test.mjs и tests/searchAnswers.test.mjs.

import { correctQuery, normalizeSearch } from './courseSearch.mjs'
import { professionInQuery } from './professions.mjs'

/**
 * @typedef {{ href: string, title: string, note: string }} SearchAnswer
 * @typedef {object} AnswerFacts  Что подставить в ответы; нет — ответ без этого.
 * @property {string | null} [phone]    мобильный из «Контактов»
 * @property {string | null} [address]
 * @property {string | null} [hours]
 * @property {number} [cancelDays]      за сколько дней до старта возвращаем всё («Оплата: рассрочка и бронь»)
 * @property {string[]} [times]         время ближайшей группы у курсов с открытой записью: «19:00–21:30»
 */

/** Вечер — занятия с 18:00. */
const EVENING_FROM = 18

/** @param {string[]} times */
function eveningNote(times) {
  const evening = times.filter((time) => Number(/^\s*(\d{1,2})/.exec(time)?.[1]) >= EVENING_FROM)
  return evening.length
    ? `После 18:00 начинаются занятия у ${evening.length} из ${times.length} курсов с открытой записью. Время — в расписании`
    : 'Время каждой группы — в расписании'
}

/** @param {number} n */
const days = (n) =>
  n % 10 === 1 && n % 100 !== 11
    ? 'день'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
      ? 'дня'
      : 'дней'

/**
 * Вопросы об условиях: эти слова курсов не называют, поэтому «цена revit» — это курсы Revit и ответ о цене.
 * @type {{ match: RegExp, answer: (facts: AnswerFacts) => SearchAnswer }[]}
 */
const QUESTIONS = [
  {
    match: /^(?:возвра[тщ]|верн(?:ут|ет|ит)|отмен|отказ|перенос|перенест)/u,
    answer: ({ cancelDays }) => ({
      href: '/about/refund',
      title: 'Возврат и перенос',
      note: cancelDays
        ? `Откажетесь за ${cancelDays} ${days(cancelDays)} до старта или раньше — вернём всё, вместе с бронью. Позже — перенос или возврат за вычетом расходов`
        : 'Когда и сколько вернём, как перенести оплату на другую группу',
    }),
  },
  {
    match: /^(?:адрес|проехат|местополож|наход)/u,
    answer: ({ address, hours }) => ({
      href: '/contacts',
      title: address ? `Адрес: ${address}` : 'Адрес учебного центра',
      note: [hours, 'Карта — в «Контактах»'].filter(Boolean).join('. '),
    }),
  },
  {
    match: /^(?:телефон|позвон|контакт|whatsapp|ватсап|вотсап)/u,
    answer: ({ phone, hours }) => ({
      href: '/contacts',
      title: phone ? `Телефон: ${phone}` : 'Телефоны',
      note: [hours, 'Можно позвонить или написать в WhatsApp'].filter(Boolean).join('. '),
    }),
  },
  {
    match: /^(?:цен[аыуе]?$|ценник|стоимост|стоит$|прайс|почем$)/u,
    answer: () => ({
      href: '/schedule',
      title: 'Цены курсов',
      note: 'Цена за человека — у каждой группы в расписании и на странице курса',
    }),
  },
  {
    match: /^(?:скидк|скидо|акци[яию]|бонус|промокод)/u,
    answer: () => ({
      href: '/about/payment',
      title: 'Скидки и бонусы',
      note: 'Платите без рассрочки — начислим бонусы на следующие курсы. Организациям вместо бонусов скидка, её видно в корзине',
    }),
  },
  {
    match: /^(?:договор|оферт|закрывающ)/u,
    answer: () => ({
      href: '/about/oferta',
      title: 'Договор',
      note: 'Для всех — договор-оферта на сайте. Организации договор и закрывающие документы подготовит менеджер',
    }),
  },
  {
    match: /^лиценз/u,
    answer: () => ({
      href: '/companies',
      title: 'Лицензия на программу',
      note: 'На всех курсах, кроме теоретических, даём лицензию — только на время обучения',
    }),
  },
  {
    match: /^вечер/u,
    answer: ({ times = [] }) => ({
      href: '/schedule',
      title: 'Занятия вечером',
      note: eveningNote(times),
    }),
  },
]

/** Слова вопросов без опечаток: «возрат» → «возврат» (№ 27). */
const QUESTION_WORDS = [
  'возврат адрес телефон контакты цена стоимость скидка скидки бонусы промокод договор оферта',
  'лицензия вечером вечерние очно сертификат сертификация рассрочка экзамен диплом',
]

/** @type {{ match: RegExp, answer: SearchAnswer }[]} */
const TOPICS = [
  {
    match: /(?<![а-яё])(?:очн|офлайн|оффлайн)/iu,
    answer: {
      href: '/companies',
      title: 'Очное обучение',
      note: 'Группы занимаются онлайн. Очно в Астане — по запросу и для компаний',
    },
  },
  {
    match: /корпоратив|сотрудник|компани|(?<![а-яё])организаци/iu,
    answer: {
      href: '/companies',
      title: 'Обучение сотрудников',
      note: 'Отдельная группа от 5 человек: условия, программы и заявка',
    },
  },
  {
    match: /сертифик|диплом|свидетельств|удостоверен|экзамен|ваучер|(?<![a-z])ac[pe](?![a-z])/iu,
    answer: {
      href: '/certification',
      title: 'Сертификаты и экзамены Autodesk',
      note: 'После курса — сертификат учебного центра. По курсам Autodesk — ещё сертификат Autodesk',
    },
  },
  {
    match: /рассроч|кредит|каспи|kaspi/iu,
    answer: {
      href: '/schedule',
      title: 'Рассрочка Kaspi',
      note: 'Платёж в месяц — на странице курса, где открыта запись. Оформляется в корзине',
    },
  },
]

/** Спрашивают об условиях, а не о курсе. @param {string} word */
const isQuestion = (word) => QUESTIONS.some(({ match }) => match.test(word))

/**
 * Запрос для поиска курсов — без слов об условиях: «цена revit» → «revit». Одни такие слова —
 * null: «адрес» курсов не ищет.
 * @param {string} query
 * @returns {string | null}
 */
export function courseQuery(query) {
  const words = normalizeSearch(query).split(' ').filter(Boolean)
  const rest = words.filter((word) => !isQuestion(word))
  if (rest.length === words.length) return query
  // «Сколько стоит», «где находитесь» — вопрос целиком, искать нечего.
  const named = rest.filter(
    (word) =>
      !/^(?:сколько|где|как|вы|ваш|за|есть|ли|у|вас|на|до|и|от|без|какая?|какие)$/u.test(word),
  )
  return named.length ? named.join(' ') : null
}

/**
 * Ответы на запрос: профессия («Курсы для конструктора») и темы, о которых спрашивают словами.
 * @param {string} query
 * @param {AnswerFacts} [facts]
 * @returns {SearchAnswer[]}
 */
export function searchAnswers(query, facts = {}) {
  const who = professionInQuery(query)
  const words = normalizeSearch(query).split(' ').filter(Boolean)
  return [
    ...(who
      ? [
          {
            href: `/courses?who=${who.slug}`,
            title: `Курсы для ${who.forWhom}`,
            note: 'Все курсы профессии в каталоге',
          },
        ]
      : []),
    ...TOPICS.flatMap(({ match, answer }) => (match.test(query) ? [answer] : [])),
    ...QUESTIONS.flatMap(({ match, answer }) =>
      words.some((word) => match.test(word)) ? [answer(facts)] : [],
    ),
  ]
}

/**
 * Опечатка в слове вопроса: «возрат», «расрочка». Исправленный запрос или null.
 * @param {string} query
 */
export const correctQuestion = (query) => correctQuery(query, QUESTION_WORDS)
