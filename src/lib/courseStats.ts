import { type PostgresAdapter, sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import { astanaToday } from '@/domain/courseSchedule.mjs'

export type CourseEvent = 'view' | 'peek' | 'add' | 'order'

/** Столбец счётчика для события (только из этого списка — в запрос не попадает ничего чужого). */
const COLUMNS = { view: 'views', peek: 'peeks', add: 'adds', order: 'orders' } as const

/**
 * +1 к счётчику курса за сегодня (по Астане) одной командой базы: строка дня создаётся при первом
 * событии, одновременные нажатия не теряются. Ошибка счётчика не мешает посетителю — только в журнал.
 */
export async function countCourseEvent(
  payload: Payload,
  courseId: number,
  event: CourseEvent,
  by = 1,
) {
  const column = sql.identifier(COLUMNS[event])
  const day = astanaToday()
  try {
    const db = (payload.db as unknown as PostgresAdapter).drizzle
    await db.execute(sql`
      INSERT INTO "course_stats" ("course_id", "day", ${column})
      VALUES (${courseId}, ${day}, ${by})
      ON CONFLICT ("course_id", "day")
      DO UPDATE SET ${column} = COALESCE("course_stats".${column}, 0) + ${by}, "updated_at" = now()
    `)
  } catch (error) {
    console.error('Счётчик интереса к курсу не записан', courseId, event, error)
  }
}

export type CourseInterestRow = {
  courseId: number
  views: number
  peeks: number
  adds: number
  orders: number
}

/** Сумма счётчиков по курсам с дня `from` (ГГГГ-ММ-ДД) включительно. */
export async function courseInterest(payload: Payload, from: string) {
  const db = (payload.db as unknown as PostgresAdapter).drizzle
  const { rows } = await db.execute(sql`
    SELECT "course_id" AS "courseId",
      COALESCE(SUM("views"), 0)::int AS "views",
      COALESCE(SUM("peeks"), 0)::int AS "peeks",
      COALESCE(SUM("adds"), 0)::int AS "adds",
      COALESCE(SUM("orders"), 0)::int AS "orders"
    FROM "course_stats"
    WHERE "day" >= ${from} AND "course_id" IS NOT NULL
    GROUP BY "course_id"
  `)
  return (rows as Record<string, unknown>[]).map(
    (row): CourseInterestRow => ({
      courseId: Number(row.courseId),
      views: Number(row.views),
      peeks: Number(row.peeks),
      adds: Number(row.adds),
      orders: Number(row.orders),
    }),
  )
}
