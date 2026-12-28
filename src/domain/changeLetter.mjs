// @ts-check
// Готовые письма о переменах (аудит 28.12.2026, № 40, 41, 43): перенос дат, отмена группы, группа снова
// состоится, перевод в другую группу, возврат денег. Сами не уходят — менеджер видит текст в админке и
// отправляет кнопкой. Условия — из «Правил возврата», новых обещаний здесь нет. Только текст, отправка —
// src/lib/changes.

import { clientLetter } from './clientLetter.mjs'

/** @typedef {import('./clientLetter.mjs').LetterBlock} LetterBlock */

const money = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })
const kzt = (/** @type {number} */ value) => `${money.format(value)} ₸`
/** @param {string} value @returns {LetterBlock} */
const text = (value) => ({ kind: 'text', text: value })

/** Подпись письма: вопрос — ответом, телефон, номер заказа. @param {{ phone: string | null, number?: string | null }} input @returns {LetterBlock} */
const footer = ({ phone, number }) => ({
  kind: 'small',
  lines: [
    `Есть вопрос — ответьте на это письмо${phone ? ` или позвоните: ${phone}` : ''}.`,
    ...(number ? [`Номер заказа: ${number}.`] : []),
  ],
})

/** @param {string | null | undefined} note @returns {LetterBlock[]} */
const noteBlock = (note) => (note ? [text(note)] : [])

/** @param {{ label: string, url: string }[]} items @param {string} note @returns {LetterBlock[]} */
const calendarBlock = (items, note) =>
  items.length ? [{ kind: 'links', title: 'Добавить первое занятие в календарь', items, note }] : []

/**
 * @typedef {object} LaunchLetter
 * @property {import('./launchChanges.mjs').ChangeKind} kind
 * @property {string} title              курс
 * @property {boolean} moved             поменялся сам старт, а не только время или формат
 * @property {string} startText          «18 января 2027»
 * @property {[string, string][]} rows   расписание группы сейчас
 * @property {string} was                как было: «11–22 января 2027, 19:00–20:30, онлайн»
 * @property {boolean} held              место оплачено или забронировано
 * @property {boolean} payer             оформлял заказ (условия о деньгах пишем только ему)
 * @property {string | null} left        «Осталось оплатить 245 281 ₸ не позже 17 января 2027.»
 * @property {string | null} link        строка о ссылке на занятие
 * @property {string | null} cabinetUrl
 * @property {string} refundUrl          «Правила возврата»
 * @property {{ label: string, url: string }[]} calendar
 * @property {string | null} phone
 * @property {string | null} number
 * @property {string | null} [note]      пояснение менеджера
 */

/** Перенос дат, отмена группы или «группа снова состоится». @param {LaunchLetter} input */
export function launchLetter(input) {
  const { kind, title, held, payer, note } = input
  if (kind === 'cancel') {
    const next = !held
      ? 'Платить за неё не нужно. Ответьте на это письмо — подберём другую дату.'
      : payer
        ? 'Выберите, как вам удобнее: перейти в другую группу или вернуть все деньги без удержаний. Напишите об этом ответом на письмо.'
        : 'Как быть дальше — перейти в другую группу или вернуть деньги, — решает тот, кто вас записал. Мы ему тоже написали.'
    return {
      subject: `Группа отменена: ${title}`,
      ...clientLetter([
        { kind: 'title', text: 'Группа отменена' },
        text('К сожалению, эта группа не состоится. Приходить и подключаться не нужно.'),
        { kind: 'facts', title, rows: [['Было', input.was]] },
        ...noteBlock(note),
        text(next),
        ...(held && payer
          ? [
              /** @type {LetterBlock} */ ({
                kind: 'links',
                title: 'Подробнее',
                items: [{ label: 'Правила возврата и переноса', url: input.refundUrl }],
              }),
            ]
          : []),
        footer(input),
      ]),
    }
  }
  const heading =
    kind === 'restore'
      ? 'Группа состоится'
      : input.moved
        ? 'Старт курса перенесли'
        : 'Расписание курса изменилось'
  /** @type {LetterBlock[]} */
  const blocks = [
    { kind: 'title', text: heading },
    {
      kind: 'facts',
      title,
      rows: [
        ...input.rows,
        ...(kind === 'move' ? [/** @type {[string, string]} */ (['Раньше было', input.was])] : []),
      ],
    },
    ...noteBlock(note),
    text(
      kind === 'restore'
        ? 'Раньше мы писали, что группа отменена. Она всё-таки состоится — расписание выше.'
        : held
          ? `Место остаётся за вами${payer ? ', платить заново не нужно' : ''}.`
          : 'Если новое расписание вам подходит, ничего делать не нужно.',
    ),
    ...(input.left ? [text(input.left)] : []),
    text(
      !held
        ? 'Не подходит — ответьте на это письмо, подберём другую дату.'
        : payer
          ? 'Если новое расписание не подходит, ответьте на это письмо: переведём в другую группу или вернём все деньги.'
          : 'Если новое расписание не подходит, ответьте на это письмо или скажите тому, кто вас записал.',
    ),
    ...(held && input.link ? [text(input.link)] : []),
    ...(held && input.cabinetUrl
      ? [
          /** @type {LetterBlock} */ ({
            kind: 'button',
            label: 'Открыть личный кабинет',
            url: input.cabinetUrl,
          }),
        ]
      : []),
    ...calendarBlock(
      held ? input.calendar : [],
      'Прежнее занятие из календаря удалите. Для iPhone, Outlook и Яндекс Календаря откройте файл invite.ics во вложении.',
    ),
    footer(input),
  ]
  return {
    subject:
      kind === 'restore' || input.moved
        ? `${heading}: ${title}, старт ${input.startText}`
        : `${heading}: ${title}`,
    ...clientLetter(blocks),
  }
}

/**
 * Перевод в другую группу.
 * @param {object} input
 * @param {string} input.title
 * @param {string} input.startText
 * @param {[string, string][]} input.rows
 * @param {string} input.was
 * @param {boolean} input.payer
 * @param {string[]} input.people        кого перевели — когда это не сам покупатель
 * @param {boolean} [input.company]      заказ оформляла организация
 * @param {boolean} input.held
 * @param {string | null} input.left
 * @param {string | null} input.link
 * @param {string | null} input.cabinetUrl
 * @param {{ label: string, url: string }[]} input.calendar
 * @param {string | null} input.phone
 * @param {string} input.number
 * @param {string | null} [input.note]
 */
export function transferLetter(input) {
  const many = input.people.length > 1
  const team = input.payer && input.company === true
  const others = input.payer && input.people.length > 0
  const heading = team
    ? 'Сотрудников перевели в другую группу'
    : others
      ? many
        ? 'Слушателей перевели в другую группу'
        : 'Слушателя перевели в другую группу'
      : 'Вас перевели в другую группу'
  return {
    subject: `${heading}: ${input.title}, старт ${input.startText}`,
    ...clientLetter([
      { kind: 'title', text: heading },
      {
        kind: 'facts',
        title: input.title,
        rows: [
          ...input.rows,
          ...(others ? [/** @type {[string, string]} */ (['Кого', input.people.join(', ')])] : []),
          ['Раньше было', input.was],
        ],
      },
      ...noteBlock(input.note),
      ...(input.payer
        ? [
            text(
              input.held
                ? 'Место в новой группе закреплено. Всё, что вы оплатили, засчитано: платить заново не нужно.'
                : 'Заказ прежний, условия оплаты не изменились.',
            ),
          ]
        : [text('Место в новой группе за вами.')]),
      ...(input.left ? [text(input.left)] : []),
      ...(input.held && input.link ? [text(input.link)] : []),
      ...(input.held && input.cabinetUrl
        ? [
            /** @type {LetterBlock} */ ({
              kind: 'button',
              label: 'Открыть личный кабинет',
              url: input.cabinetUrl,
            }),
          ]
        : []),
      ...calendarBlock(
        input.held ? input.calendar : [],
        'Прежнее занятие из календаря удалите. Для iPhone, Outlook и Яндекс Календаря откройте файл invite.ics во вложении.',
      ),
      footer(input),
    ]),
  }
}

/** Куда вернули: по способу оплаты, как в «Правилах возврата». */
const BACK_TO = /** @type {Record<import('./orderMoney.mjs').MoneyMethod, string>} */ ({
  card: 'на карту, с которой платили',
  kaspi: 'в Kaspi',
  'kaspi-credit': 'через Kaspi, где оформляли рассрочку',
  invoice: 'на счёт организации',
  bonus: 'бонусами, с прежним сроком',
})

/**
 * Возврат денег — целиком или частью. Причину, которую менеджер вписал для своих, клиенту не показываем.
 * @param {object} input
 * @param {string[]} input.titles        курсы: от которых отказались, иначе все курсы заказа
 * @param {number} input.amount
 * @param {number} input.came            сколько всего пришло по заказу
 * @param {number} input.back            сколько всего вернули вместе с этим возвратом
 * @param {import('./orderMoney.mjs').MoneyMethod} input.method
 * @param {import('./orderMoney.mjs').RefundPlace | null} input.place
 * @param {string[]} input.people        кто отказался, когда за других платит организация
 * @param {string | null} input.left     сколько теперь к оплате — если заплатит заново
 * @param {string | null} input.phone
 * @param {string} input.refundUrl
 * @param {string} input.number
 * @param {string | null} [input.note]
 */
export function refundLetter(input) {
  /** @type {[string, string][]} */
  const rows = [
    ['Вернули', `${kzt(input.amount)} ${BACK_TO[input.method]}`],
    ...(input.back < input.came || input.back !== input.amount
      ? [
          /** @type {[string, string]} */ (['Оплачено по заказу', kzt(input.came)]),
          /** @type {[string, string]} */ (['Возвращено всего', kzt(input.back)]),
        ]
      : []),
    ...(input.people.length
      ? [/** @type {[string, string]} */ (['Кто отказался', input.people.join(', ')])]
      : []),
  ]
  const next =
    input.place === 'leave'
      ? 'Запись на курс отменена, место освободили. Занятия и записи уроков в личном кабинете закрыты; выданный сертификат остаётся.'
      : input.place === 'again'
        ? `Место закрепим, когда придёт новая оплата.${input.left ? ` ${input.left}` : ''}`
        : 'Место на курсе остаётся за вами, расписание прежнее. Доплачивать эту сумму не нужно.'
  return {
    subject: `Вернули ${kzt(input.amount)}: ${input.titles[0] ?? 'заказ'}${input.titles.length > 1 ? ` и ещё ${input.titles.length - 1}` : ''}`,
    ...clientLetter([
      { kind: 'title', text: 'Вернули вам деньги' },
      { kind: 'facts', title: input.titles.join(', ') || 'Ваш заказ', rows },
      ...noteBlock(input.note),
      text(next),
      {
        kind: 'links',
        title: 'Подробнее',
        items: [{ label: 'Правила возврата и переноса', url: input.refundUrl }],
      },
      footer(input),
    ]),
  }
}
