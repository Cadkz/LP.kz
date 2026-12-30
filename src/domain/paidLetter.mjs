// @ts-check
// Письмо клиенту об оплате: картой (подтвердил банк) или по отметке менеджера — бронь, вся сумма,
// остаток, рассрочка Kaspi, бонусы. Главное в нём — на какой курс человек записан, когда старт и
// что делать дальше. Только текст, отправка — src/lib/paidMail.ts.

import { clientLetter, coursesTitle } from './clientLetter.mjs'
import { untilText } from './invoiceTime.mjs'
import { LINK_IN_CABINET } from './lessonLink.mjs'

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
/** @param {number} n */
const kzt = (n) => `${money.format(n)} ₸`

/**
 * @typedef {{ title: string, startText: string, online: boolean, rows: [string, string][] }} PaidCourse
 *   startText — «11 января 2027»
 */

/**
 * @param {object} input
 * @param {string} input.number
 * @param {number} input.amount
 * @param {number} input.left            сколько осталось после этой оплаты
 * @param {string | null} [input.until]  последний день доплаты; у курсов он разный — null
 * @param {string | null} input.cardMask карта из ответа банка
 * @param {'card' | 'credit' | 'bonus' | 'manual'} input.method
 * @param {boolean} input.company        платит организация за сотрудников
 * @param {boolean} input.test           тестовый платёж или отметка на тестовой копии сайта
 * @param {PaidCourse[]} input.courses
 * @param {string | null} input.cabinetUrl  кабинет включён — его адрес
 * @param {string | null} [input.peopleUrl] организация ещё не вписала сотрудников — ссылка на форму
 * @param {string | null} input.payUrl      остаток можно оплатить картой — ссылка
 * @param {{ label: string, url: string }[]} input.calendar
 * @param {import('./clientLetter.mjs').LetterBlock[]} [input.refund] что вернём, если передумает
 */
export function paidLetter(input) {
  const { left, until = null, courses, cabinetUrl, peopleUrl = null } = input
  const booked = left > 0
  const names = coursesTitle(courses.map((course) => course.title))
  const start = courses.length === 1 ? `, старт ${courses[0]?.startText}` : ''
  const online = courses.some((course) => course.online)
  const done = !input.company
    ? 'Вы записаны'
    : peopleUrl
      ? 'Места закреплены'
      : 'Сотрудники записаны'

  /** Что дальше. */
  const next = booked
    ? [
        `Осталось оплатить ${kzt(left)} ${untilText(until)}.${online ? ' После этого откроются ссылки на занятия и записи уроков.' : ''}`,
        ...(input.payUrl ? [] : ['Чтобы оплатить остаток, ответьте на это письмо: пришлём счёт.']),
      ]
    : [
        cabinetUrl
          ? `${online ? `${LINK_IN_CABINET}, там же будут записи уроков и сертификат.` : 'Расписание, записи уроков и сертификат — в личном кабинете.'} Накануне старта пришлём напоминание.`
          : `Накануне старта пришлём напоминание${online ? ' со ссылкой на занятие' : ' с адресом'}.`,
      ]
  const signIn = input.company
    ? `Каждый сотрудник входит в кабинет со своей почтой${peopleUrl ? ', которую вы впишете' : ' из заказа'}. В первый раз нужно зарегистрироваться.`
    : 'Входите в кабинет с этой почтой. Если вы там впервые, нажмите «Зарегистрироваться».'
  const paid = {
    card: `Оплачено картой${input.cardMask ? ` ${input.cardMask}` : ''}: ${kzt(input.amount)}.`,
    credit: `Рассрочка Kaspi одобрена: ${kzt(input.amount)}.`,
    bonus: `Списано бонусами: ${kzt(input.amount)}.`,
    manual: `Оплата получена: ${kzt(input.amount)}.`,
  }[input.method]

  return {
    subject: `${booked ? 'Место забронировано' : done}: ${names}${start}`,
    ...clientLetter([
      {
        kind: 'title',
        text: booked ? 'Место забронировано' : peopleUrl ? done : `${done} на курс`,
      },
      ...courses.map(
        (course) =>
          /** @type {const} */ ({ kind: 'facts', title: course.title, rows: course.rows }),
      ),
      ...(peopleUrl
        ? [
            /** @type {const} */ ({
              kind: 'text',
              text: 'Осталось вписать, кто будет учиться: ФИО, телефон и почту каждого сотрудника. Можно не всех сразу.',
            }),
            /** @type {const} */ ({ kind: 'button', label: 'Вписать сотрудников', url: peopleUrl }),
          ]
        : []),
      ...next.map((text) => /** @type {const} */ ({ kind: 'text', text })),
      ...(booked && input.payUrl
        ? [/** @type {const} */ ({ kind: 'button', label: 'Оплатить остаток', url: input.payUrl })]
        : []),
      ...(cabinetUrl
        ? [
            ...(booked
              ? []
              : [
                  /** @type {const} */ ({
                    kind: 'button',
                    label: 'Открыть личный кабинет',
                    url: cabinetUrl,
                  }),
                ]),
            /** @type {const} */ ({
              kind: 'text',
              text: booked ? `Личный кабинет: ${cabinetUrl}. ${signIn}` : signIn,
            }),
          ]
        : []),
      ...(input.calendar.length
        ? [
            /** @type {const} */ ({
              kind: 'links',
              title: 'Добавить первое занятие в календарь',
              items: input.calendar,
              note: 'Для iPhone, Outlook и Яндекс Календаря откройте файл invite.ics во вложении.',
            }),
          ]
        : []),
      ...(input.refund ?? []),
      {
        kind: 'small',
        lines: [
          'Есть вопрос — просто ответьте на это письмо.',
          paid,
          `Номер заказа: ${input.number}.`,
          ...(input.test
            ? [
                input.method === 'card'
                  ? 'Тестовый платёж: деньги не списывались.'
                  : 'Письмо с тестовой копии сайта.',
              ]
            : []),
        ],
      },
    ]),
  }
}
