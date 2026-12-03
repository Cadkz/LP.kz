// @ts-check
/**
 * Запуски курсов из Google-таблицы «Расписание курсов» — решение «гибрид» (DECISIONS.md, 03.12.2026):
 * таблицу ведёт администратор УЦ, сайт читает её раз в сутки и кнопкой «Прочитать сейчас».
 * Запуск узнаётся по коду из таблицы. Поправленный в админке вручную — с пометкой «изменено
 * вручную», таблица его больше не перезаписывает. Заведённые в админке (без таблицы) не трогаются.
 * Пропавший из таблицы — не удаляется, а скрывается с пометкой «нет в таблице».
 * Здесь только план: что создать, что обновить. Пишет src/lib/launchSync.ts. Без базы и сети.
 */
import { courseWords, MATCH_SCORE, titleScore } from './courseSchedule.mjs'
import { lpId } from './courseSync.mjs'

/** @typedef {import('./courseSchedule.mjs').CourseGroup} CourseGroup */

/**
 * Поля запуска, которые приносит таблица. Правка любого из них в админке — «изменено вручную».
 * «Открыть продажу раньше» — решение сайта, не таблицы: в список не входит.
 */
export const SHEET_FIELDS = /** @type {const} */ ([
  'titleInSheet',
  'course',
  'start',
  'end',
  'days',
  'time',
  'format',
  'place',
  'teacherName',
  'trainer',
  'price',
  'seatsMin',
  'seatsMax',
  'status',
])

/**
 * «онлайн», «Zoom» — онлайн; «офлайн», «очно», адрес — очно в центре; пусто — онлайн.
 * @returns {'online' | 'offline'}
 */
export function formatOf(/** @type {string} */ place) {
  const text = (place ?? '').toLowerCase()
  if (!text.trim()) return 'online'
  if (/офлайн|оффлайн|очно|в центре|ауд|офис|ул\.|пр\.|астана|алматы/.test(text)) return 'offline'
  return 'online'
}

/** Цена строкой из таблицы → число тенге или null. */
function priceOf(/** @type {string | null} */ value) {
  const amount = Number(value)
  return Number.isFinite(amount) && amount > 0 ? amount : null
}

/**
 * Код запуска — ключ строки таблицы. Код у разных строк бывает одинаковым (опечатка таблицы:
 * «2611-CVLG» дважды) — тогда к коду добавляется дата начала, чтобы строки не затирали друг друга.
 * Пустой код — по названию и дате.
 * @param {CourseGroup[]} groups
 * @returns {string[]}
 */
export function sheetKeys(groups) {
  const counts = new Map()
  for (const group of groups) counts.set(group.code, (counts.get(group.code) ?? 0) + 1)
  return groups.map((group) => {
    if (!group.code) return `${courseWords(group.title).join('-')}/${group.start}`
    return counts.get(group.code) > 1 ? `${group.code}/${group.start}` : group.code
  })
}

/**
 * @typedef {{ id: number, title: string, aliases: string[], lpId: string | null }} SyncCourse
 * @typedef {{ id: number, title: string, sheetNames: string[] }} SyncTrainer
 */

const nameWords = (/** @type {string} */ name) =>
  name
    .toLowerCase()
    .replaceAll('ё', 'е')
    .split(/[^a-zа-яәғқңөұүһі]+/)
    .filter(Boolean)

/**
 * Тренер по имени из таблицы: «Габидулин Вилен» — это «Габидулин Вилен Михайлович» (все слова
 * из таблицы есть в имени тренера, фамилия совпадает). Или имя вписано в «Как записан в таблице».
 * @param {string} name
 * @param {SyncTrainer[]} trainers
 * @returns {number | null}
 */
export function matchTrainer(name, trainers) {
  const words = nameWords(name)
  if (!words.length) return null
  const joined = words.join(' ')
  for (const trainer of trainers)
    if (trainer.sheetNames.some((alias) => nameWords(alias).join(' ') === joined)) return trainer.id
  const found = trainers.filter((trainer) => {
    const own = nameWords(trainer.title)
    return own[0] === words[0] && words.every((word) => own.includes(word))
  })
  return found.length === 1 ? (found[0]?.id ?? null) : null
}

/**
 * Курс сайта для строки таблицы: по номеру программы l-p.kz из ссылки, иначе «Другое название»
 * совпало с названием в таблице, иначе похожее название (как сверка на cad.kz).
 * @param {CourseGroup} group
 * @param {SyncCourse[]} courses
 * @returns {number | null}
 */
export function matchCourse(group, courses) {
  const id = lpId(group.link)
  const own = id ? courses.find((course) => course.lpId === id) : undefined
  if (own) return own.id
  const title = courseWords(group.title).join(' ')
  const alias = courses.find((course) =>
    course.aliases.some((name) => courseWords(name).join(' ') === title),
  )
  if (alias) return alias.id
  let best = { id: /** @type {number | null} */ (null), score: 0 }
  for (const course of courses) {
    const score = titleScore(course.title, group.title)
    if (score > best.score) best = { id: course.id, score }
  }
  return best.score >= MATCH_SCORE ? best.id : null
}

/** День ГГГГ-ММ-ДД → дата для базы: полдень UTC, в любом часовом поясе тот же день. */
export function dayToDate(/** @type {string} */ day) {
  return day ? `${day}T12:00:00.000Z` : null
}

/** Дата из базы → день ГГГГ-ММ-ДД по Астане (UTC+5). */
export function dateToDay(/** @type {string | null | undefined} */ value) {
  if (!value) return ''
  const time = new Date(value).getTime()
  if (Number.isNaN(time)) return ''
  return new Date(time + 5 * 3600_000).toISOString().slice(0, 10)
}

/**
 * Данные запуска из строки таблицы (без связи с курсом и тренером — их ставит план).
 * @param {CourseGroup} group
 */
export function rowData(group) {
  return {
    titleInSheet: group.title,
    start: /** @type {string} */ (dayToDate(group.start)),
    end: dayToDate(group.end || group.start),
    days: group.days,
    time: group.time || null,
    format: formatOf(group.format),
    place: group.format || null,
    teacherName: group.teacher || null,
    price: priceOf(group.price),
    seatsMin: group.seatsMin ?? null,
    seatsMax: group.seatsMax ?? null,
    status: group.status,
    programLink: group.link || null,
  }
}

/**
 * @typedef {{ id: number, code: string | null, source: string | null, manualEdit: boolean | null,
 *   missing: boolean | null, sheetRow: unknown }} SyncLaunch
 * @typedef {ReturnType<typeof rowData> & { course: number | null, trainer: number | null }} LaunchData
 * @typedef {object} LaunchPlan
 * @property {{ code: string, data: LaunchData }[]} create  Новые строки таблицы.
 * @property {{ id: number, code: string, data: LaunchData }[]} update  Совпали по коду, не правились вручную.
 * @property {{ id: number, code: string, data: LaunchData }[]} manual  Правились вручную: только снимок строки.
 * @property {number[]} missing  Пропали из таблицы — скрыть.
 * @property {number[]} back  Были «нет в таблице», а теперь снова в ней.
 * @property {string[]} noCourse  Строки, для которых курс на сайте не нашёлся (название таблицы).
 */

/**
 * План синхронизации запусков с таблицей.
 * @param {{ groups: CourseGroup[], launches: SyncLaunch[], courses: SyncCourse[],
 *   trainers: SyncTrainer[] }} input
 * @returns {LaunchPlan}
 */
export function planLaunchSync({ groups, launches, courses, trainers }) {
  /** @type {LaunchPlan} */
  const plan = { create: [], update: [], manual: [], missing: [], back: [], noCourse: [] }
  const keys = sheetKeys(groups)
  const byCode = new Map(
    launches.filter((launch) => launch.source === 'sheet' && launch.code).map((l) => [l.code, l]),
  )
  const seen = new Set()
  const noCourse = new Set()
  groups.forEach((group, index) => {
    const code = keys[index] ?? group.code
    if (seen.has(code)) return
    seen.add(code)
    const course = matchCourse(group, courses)
    if (course == null) noCourse.add(group.title)
    /** @type {LaunchData} */
    const data = {
      ...rowData(group),
      course,
      trainer: matchTrainer(group.teacher, trainers),
    }
    const existing = byCode.get(code)
    if (!existing) plan.create.push({ code, data })
    else if (existing.manualEdit) plan.manual.push({ id: existing.id, code, data })
    else plan.update.push({ id: existing.id, code, data })
    if (existing?.missing) plan.back.push(existing.id)
  })
  for (const launch of byCode.values())
    if (launch.code && !seen.has(launch.code) && !launch.missing) plan.missing.push(launch.id)
  plan.noCourse = [...noCourse]
  return plan
}

/** День через months месяцев: 2026-12-03 + 3 → 2027-03-03 (31-е — на последний день месяца). */
export function addMonths(/** @type {string} */ day, /** @type {number} */ months) {
  const [year, month, date] = day.split('-').map(Number)
  const target = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1 + months, 1))
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate()
  target.setUTCDate(Math.min(date ?? 1, last))
  return target.toISOString().slice(0, 10)
}

/** Резерв — старт дальше чем через 3 месяца (ТЗ). */
export const RESERVE_MONTHS = 3

/**
 * Что можно сделать с запуском на сайте:
 * - sale — «Записаться» (набор открыт, старт не раньше сегодня и не дальше 3 месяцев или
 *   «Открыть продажу раньше»);
 * - reserve — «Записаться в резерв» (старт дальше 3 месяцев);
 * - running — уже идёт или набор закрыт («Запущен» в таблице), записаться нельзя;
 * - hidden — отменён, нет в таблице, закончился или без даты: на сайте не показывается.
 * @param {{ start?: string | null, end?: string | null, status?: string | null,
 *   missing?: boolean | null, earlySale?: boolean | null }} launch
 * @param {string} today ГГГГ-ММ-ДД по Астане
 * @returns {'sale' | 'reserve' | 'running' | 'hidden'}
 */
export function saleState(launch, today) {
  const start = dateToDay(launch.start)
  const end = dateToDay(launch.end) || start
  if (!start || launch.missing || launch.status === 'cancelled') return 'hidden'
  if (end < today) return 'hidden'
  if (launch.status === 'started' || start < today) return 'running'
  if (start > addMonths(today, RESERVE_MONTHS) && !launch.earlySale) return 'reserve'
  return 'sale'
}

/**
 * Платёж в месяц по рассрочке Kaspi: цена / срок, вверх до целого тенге (решение 03.12.2026,
 * пока УЦ не сказал о наценке). Считает только сервер.
 * @param {number | null | undefined} price
 * @param {number | null | undefined} months
 */
export function monthlyPayment(price, months) {
  if (!price || price <= 0 || !months || months < 2) return null
  return Math.ceil(price / months)
}

/**
 * Кнопка курса (ТЗ): есть запуск в продаже — «Записаться»; есть только далёкие — «Записаться
 * в резерв»; запусков нет — «Корпоративный запуск» (от 5 человек, без цены).
 * @param {('sale' | 'reserve' | 'running' | 'hidden')[]} states
 * @returns {'sale' | 'reserve' | 'corporate'}
 */
export function courseAction(states) {
  if (states.includes('sale')) return 'sale'
  if (states.includes('reserve')) return 'reserve'
  return 'corporate'
}
