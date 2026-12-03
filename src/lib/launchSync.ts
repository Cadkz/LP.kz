import type { Payload } from 'payload'
import { astanaToday, type CourseGroup, programs } from '../domain/courseSchedule.mjs'
import { courseSlug, isAlive, lpId, lpIdFromKey, lpKey, tablePrice } from '../domain/courseSync.mjs'
import {
  type LaunchData,
  planLaunchSync,
  type SyncCourse,
  type SyncLaunch,
  type SyncTrainer,
} from '../domain/launchSync.mjs'

/**
 * Запись плана синхронизации (src/domain/launchSync.mjs) в базу: запуски, новые курсы по
 * таблице (как на cad.kz: есть ссылка на программу l-p.kz и будущий запуск), цены курсов.
 * Пишется с context.fromSheet — эти правки не считаются ручными (src/cms/collections/launches.ts).
 */
const options = { overrideAccess: true, depth: 0, context: { fromSheet: true } } as const

export type SyncReport = {
  created: number
  updated: number
  unchanged: number
  manual: number
  missing: number
  back: number
  newCourses: string[]
  prices: { title: string; before: number | null; after: number }[]
  noCourse: string[]
  errors: string[]
}

const list = (text: string | null | undefined) =>
  (text ?? '')
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)

async function allCourses(payload: Payload): Promise<(SyncCourse & { price: number | null })[]> {
  const { docs } = await payload.find({
    collection: 'courses',
    pagination: false,
    select: { title: true, aliases: true, legacyKey: true, price: true },
    ...options,
  })
  return docs.map((doc) => ({
    id: doc.id,
    title: doc.title,
    aliases: list(doc.aliases),
    lpId: lpIdFromKey(doc.legacyKey),
    price: doc.price ?? null,
  }))
}

async function allTrainers(payload: Payload): Promise<SyncTrainer[]> {
  const { docs } = await payload.find({
    collection: 'trainers',
    pagination: false,
    select: { title: true, sheetNames: true },
    ...options,
  })
  return docs.map((doc) => ({ id: doc.id, title: doc.title, sheetNames: list(doc.sheetNames) }))
}

async function sheetLaunches(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'launches',
    where: { source: { equals: 'sheet' } },
    pagination: false,
    select: { code: true, source: true, manualEdit: true, missing: true, sheetRow: true },
    ...options,
  })
  return docs.map(
    (doc): SyncLaunch => ({
      id: doc.id,
      code: doc.code ?? null,
      source: doc.source ?? null,
      manualEdit: doc.manualEdit ?? false,
      missing: doc.missing ?? false,
      sheetRow: doc.sheetRow ?? null,
    }),
  )
}

/**
 * Курсы, которых на сайте ещё нет: строка таблицы со ссылкой на программу l-p.kz и будущим
 * запуском. Заводятся опубликованными (как на cad.kz); описание — переносом со старого сайта.
 */
async function createCourses(payload: Payload, groups: CourseGroup[], courses: SyncCourse[]) {
  const today = astanaToday()
  const created: (SyncCourse & { price: number | null })[] = []
  for (const program of programs(groups, today)) {
    const id = lpId(program.link)
    if (!id || !isAlive(program.groups, today)) continue
    if (courses.some((course) => course.lpId === id)) continue
    const price = Number(tablePrice([program], today)) || null
    const online = program.groups.some((group) => !/офлайн|очно/i.test(group.format))
    const offline = program.groups.some((group) => /офлайн|очно/i.test(group.format))
    const doc = await payload.create({
      collection: 'courses',
      data: {
        title: program.title,
        slug: courseSlug(program.title),
        status: 'published',
        price,
        formats: [...(offline ? ['offline' as const] : []), ...(online ? ['online' as const] : [])],
        legacyKey: lpKey(id),
        legacyUrl: program.link,
      },
      ...options,
    })
    created.push({ id: doc.id, title: doc.title, aliases: [], lpId: id, price })
  }
  return created
}

/** JSON с ключами по алфавиту: база (jsonb) хранит ключи в своём порядке. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`
  if (value && typeof value === 'object')
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stable((value as Record<string, unknown>)[key])}`)
      .join(',')}}`
  return JSON.stringify(value ?? null)
}

/** Строка таблицы не изменилась с прошлого чтения — запуск не переписываем. */
const same = (row: unknown, data: LaunchData) => stable(row) === stable(data)

/**
 * Синхронизация после удачного чтения таблицы. Ошибка одной записи не останавливает остальные —
 * она попадает в отчёт.
 */
export async function syncLaunches(payload: Payload, groups: CourseGroup[]): Promise<SyncReport> {
  const report: SyncReport = {
    created: 0,
    updated: 0,
    unchanged: 0,
    manual: 0,
    missing: 0,
    back: 0,
    newCourses: [],
    prices: [],
    noCourse: [],
    errors: [],
  }
  const courses = await allCourses(payload)
  const fresh = await createCourses(payload, groups, courses)
  report.newCourses = fresh.map((course) => course.title)
  const [trainers, launches] = await Promise.all([allTrainers(payload), sheetLaunches(payload)])
  const plan = planLaunchSync({
    groups,
    launches,
    courses: [...courses, ...fresh],
    trainers,
  })
  report.noCourse = plan.noCourse
  const rows = new Map(launches.map((launch) => [launch.id, launch]))
  const back = new Set(plan.back)
  const attempt = async (what: string, work: () => Promise<unknown>) => {
    try {
      await work()
    } catch (error) {
      report.errors.push(`${what}: ${error instanceof Error ? error.message : 'ошибка'}`)
    }
  }
  for (const { code, data } of plan.create)
    await attempt(code, async () => {
      await payload.create({
        collection: 'launches',
        data: { ...data, code, source: 'sheet', sheetRow: data, missing: false },
        ...options,
      })
      report.created++
    })
  for (const { id, code, data } of plan.update) {
    if (same(rows.get(id)?.sheetRow, data) && !back.has(id)) {
      report.unchanged++
      continue
    }
    await attempt(code, async () => {
      await payload.update({
        collection: 'launches',
        id,
        data: { ...data, sheetRow: data, missing: false },
        ...options,
      })
      report.updated++
    })
  }
  for (const { id, code, data } of plan.manual) {
    if (same(rows.get(id)?.sheetRow, data) && !back.has(id)) continue
    await attempt(code, async () => {
      await payload.update({
        collection: 'launches',
        id,
        data: { sheetRow: data, missing: false },
        ...options,
      })
      report.manual++
    })
  }
  for (const id of plan.missing)
    await attempt(`запуск ${id}`, async () => {
      await payload.update({ collection: 'launches', id, data: { missing: true }, ...options })
      report.missing++
    })
  report.back = plan.back.length
  await updatePrices(payload, groups, [...courses, ...fresh], report)
  return report
}

/** Цена курса — как у ближайшего запуска с открытым набором в таблице (как на cad.kz). */
async function updatePrices(
  payload: Payload,
  groups: CourseGroup[],
  courses: (SyncCourse & { price?: number | null })[],
  report: SyncReport,
) {
  const today = astanaToday()
  const byLp = new Map<string, ReturnType<typeof programs>>()
  for (const program of programs(groups, today)) {
    const id = lpId(program.link)
    if (id) byLp.set(id, [...(byLp.get(id) ?? []), program])
  }
  for (const course of courses) {
    const own = course.lpId ? byLp.get(course.lpId) : undefined
    if (!own) continue
    const price = Number(tablePrice(own, today))
    if (!price || price === course.price) continue
    try {
      await payload.update({ collection: 'courses', id: course.id, data: { price }, ...options })
      report.prices.push({ title: course.title, before: course.price ?? null, after: price })
    } catch (error) {
      report.errors.push(`${course.title}: ${error instanceof Error ? error.message : 'ошибка'}`)
    }
  }
}
