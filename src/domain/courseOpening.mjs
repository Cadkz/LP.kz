// @ts-check
// Подписка на открытие записи (ТЗ: «для предварительных нужно уведомление, когда курс откроется
// к покупке»). Резерв — старт дальше 3 месяцев. Когда у курса появляется запуск, на который можно
// записаться, человеку уходит письмо, а менеджеру — дело в лиде. Здесь только правила: какой
// запуск считать открывшимся и что написать в письме. База, почта и Битрикс24 — src/lib/courseOpening.ts.

import { saleState } from './launchSync.mjs'

/** Сколько раз пробовать отправить письмо или поставить дело, прежде чем сдаться. */
export const MAX_TRIES = 5

/**
 * Запуск, на который подписчик теперь может записаться: сначала тот, на который он вставал
 * в резерв, иначе ближайший из открытых у курса. Нет открытых — null.
 * @template {{ id: number, start?: string | null, end?: string | null, status?: string | null,
 *   missing?: boolean | null, earlySale?: boolean | null }} L
 * @param {{ launch: number | null }} subscription
 * @param {L[]} launches Запуски курса подписки.
 * @param {string} today ГГГГ-ММ-ДД по Астане.
 * @returns {L | null}
 */
export function openedLaunch(subscription, launches, today) {
  const open = launches
    .filter((launch) => saleState(launch, today) === 'sale')
    .sort((a, b) => String(a.start).localeCompare(String(b.start)))
  return open.find((launch) => launch.id === subscription.launch) ?? open[0] ?? null
}

/**
 * Что ещё сделать по подписке: письмо и дело пробуем, пока не вышло и попытки не кончились.
 * off — не настроено (почта сайта или Битрикс24), сделать нельзя: человеку это видно в админке.
 * @param {{ mail?: string | null, mailTries?: number | null, task?: string | null, taskTries?: number | null }} s
 */
export function pendingSteps(s) {
  const left = (/** @type {string | null | undefined} */ state, /** @type {number} */ tries) =>
    (state === 'pending' || state === 'failed') && tries < MAX_TRIES
  return { mail: left(s.mail, s.mailTries ?? 0), task: left(s.task, s.taskTries ?? 0) }
}

/** @param {string} value */
function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

/**
 * Письмо подписчику: открылась запись на курс. Коротко и по делу: курс, даты, формат, ссылка.
 * @param {{ name: string, course: string, period: string, format: string, url: string,
 *   phone: string | null }} input  phone — телефон центра для вопросов (из «Контакты и подвал»).
 */
export function openingMail(input) {
  const subject = `Открылась запись: ${input.course}`
  const lines = [
    `Здравствуйте, ${input.name}!`,
    '',
    `Вы записывались в резерв на курс «${input.course}». Запись открыта: ${input.period}, ${input.format}.`,
    '',
    `Записаться: ${input.url}`,
    '',
    input.phone
      ? `Менеджер позвонит вам, чтобы подтвердить место. Вопросы — по телефону ${input.phone}.`
      : 'Менеджер позвонит вам, чтобы подтвердить место.',
    '',
    'Учебный центр «Лайн-Практик»',
  ]
  const html = [
    `<p>Здравствуйте, ${escapeHtml(input.name)}!</p>`,
    `<p>Вы записывались в резерв на курс «${escapeHtml(input.course)}». Запись открыта: ${escapeHtml(input.period)}, ${escapeHtml(input.format)}.</p>`,
    `<p><a href="${escapeHtml(input.url)}">Записаться на курс</a></p>`,
    `<p>${escapeHtml(lines[6] ?? '')}</p>`,
    '<p>Учебный центр «Лайн-Практик»</p>',
  ].join('\n')
  return { subject, text: lines.join('\n'), html }
}
