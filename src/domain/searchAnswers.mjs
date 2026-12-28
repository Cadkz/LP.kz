// @ts-check
// Короткие ответы в поиске (аудит 25.12.2026, № 10): «очно», «сертификат», «рассрочка» и профессия —
// раньше поиск по ним был пуст. Проверяет tests/professions.test.mjs.

import { professionInQuery } from './professions.mjs'

/** @typedef {{ href: string, title: string, note: string }} SearchAnswer */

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

/**
 * Ответы на запрос: профессия («Курсы для конструктора») и темы, о которых спрашивают словами.
 * @param {string} query
 * @returns {SearchAnswer[]}
 */
export function searchAnswers(query) {
  const who = professionInQuery(query)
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
  ]
}
