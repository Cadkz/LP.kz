import type { Payload } from 'payload'
import {
  type CourseGroup,
  parseCsv,
  parseSchedule,
  scheduleCsvUrl,
} from '../domain/courseSchedule.mjs'
import { loadState, saveState } from './integrations'
import { type SyncReport, syncLaunches } from './launchSync'

/**
 * Чтение Google-таблицы «Расписание курсов» (решение «гибрид», DECISIONS.md): раз в сутки по
 * расписанию Vercel (/api/cron/course-schedule) и кнопкой «Прочитать сейчас» на странице
 * «Расписание курсов» в админке. Прочитанное сразу становится запусками (src/lib/launchSync.ts);
 * страницы сайта таблицу не ждут — берут запуски из базы. Google не ответил — запуски остаются
 * прежними, в админке видна причина. Таблица — COURSE_SCHEDULE_URL или таблица УЦ по умолчанию.
 */
const STATE_KEY = 'course-schedule'
const FETCH_MS = 10_000

export type ScheduleState = {
  /** Когда таблица в последний раз прочиталась, ISO; null — ни разу. */
  fetchedAt: string | null
  /** Когда пробовали читать в последний раз, ISO. */
  triedAt: string
  /** Строк-запусков в таблице при последнем чтении. */
  rows: number
  /** Ошибка последней попытки; null — прочиталась. */
  error: string | null
  /** Кто запустил: расписание или кнопка. */
  by: 'cron' | 'button'
  report: SyncReport | null
}

/** Прочитать таблицу. Ошибку — словами для админки. */
async function download(): Promise<CourseGroup[]> {
  const url = scheduleCsvUrl(process.env.COURSE_SCHEDULE_URL)
  let response: Response
  try {
    response = await fetch(url, {
      redirect: 'follow',
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_MS),
    })
  } catch {
    throw new Error('Google Таблица не ответила вовремя')
  }
  const type = response.headers.get('content-type') ?? ''
  if (!response.ok || /text\/html/i.test(type))
    throw new Error(
      'таблица закрыта: в Google Таблице «Настройки доступа» → «Все, у кого есть ссылка» → «Читатель»',
    )
  const groups = parseSchedule(parseCsv(await response.text()))
  if (!groups)
    throw new Error('в таблице нет строки с колонками «Наименование курса» и «Дата начала»')
  return groups
}

/** Последнее чтение таблицы — для страницы админки. */
export function scheduleState(payload: Payload) {
  return loadState<ScheduleState>(payload, STATE_KEY)
}

/** Прочитать таблицу сейчас и обновить запуски. */
export async function readScheduleNow(
  payload: Payload,
  by: ScheduleState['by'],
): Promise<ScheduleState> {
  const before = await scheduleState(payload).catch(() => null)
  const triedAt = new Date().toISOString()
  let state: ScheduleState
  try {
    const groups = await download()
    const report = await syncLaunches(payload, groups)
    state = { fetchedAt: triedAt, triedAt, rows: groups.length, error: null, by, report }
  } catch (error) {
    state = {
      fetchedAt: before?.fetchedAt ?? null,
      triedAt,
      rows: before?.rows ?? 0,
      error: error instanceof Error ? error.message : 'ошибка чтения',
      by,
      report: before?.report ?? null,
    }
  }
  await saveState(payload, STATE_KEY, state)
  return state
}
