import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { guessCover } from '../domain/courseCover.mjs'

/** Темы, у которых по названию обложку не угадать: «Онлайн-курсы для проектировщиков» — Revit. */
const TOPIC_COVERS: [RegExp, string][] = [[/проектировщ/iu, 'c1']]

type Row = { id: number; title: string }

/**
 * Обложки программам и темам по названию (Revit → 1, LIRA-FEM и SCAD → 4, Civil 3D → 6, AutoCAD
 * и NanoCAD → 8, 3ds Max → 9, SolidWorks → 10, АВС-KZ → 12б, 1С → 15…). Только пустым — ручной
 * выбор не трогаем. Курсам не ставим: у них обложка подбирается по названию на лету.
 */
async function fillCovers(db: MigrateUpArgs['db'], table: 'software' | 'course_topics') {
  const locales = sql.raw(`"${table}_locales"`)
  const main = sql.raw(`"${table}"`)
  const enumType = sql.raw(`"enum_${table}_cover"`)
  const { rows } = await db.execute(sql`
    SELECT t.id, l.title FROM ${main} t
    JOIN ${locales} l ON l._parent_id = t.id AND l._locale = 'ru'
    WHERE t.cover IS NULL`)
  for (const row of rows as Row[]) {
    const extra = table === 'course_topics' ? TOPIC_COVERS.find(([re]) => re.test(row.title)) : null
    const cover = guessCover(row.title) ?? extra?.[1] ?? null
    if (cover)
      await db.execute(sql`UPDATE ${main} SET cover = ${cover}::${enumType} WHERE id = ${row.id}`)
  }
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_courses_cover" AS ENUM('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12a', 'c12b', 'c13', 'c14', 'c15', 'c16');
  CREATE TYPE "public"."enum_course_topics_cover" AS ENUM('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12a', 'c12b', 'c13', 'c14', 'c15', 'c16');
  CREATE TYPE "public"."enum_software_cover" AS ENUM('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12a', 'c12b', 'c13', 'c14', 'c15', 'c16');
  ALTER TABLE "courses" ADD COLUMN "cover" "enum_courses_cover";
  ALTER TABLE "course_topics" ADD COLUMN "cover" "enum_course_topics_cover";
  ALTER TABLE "software" ADD COLUMN "cover" "enum_software_cover";`)
  await fillCovers(db, 'software')
  await fillCovers(db, 'course_topics')
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses" DROP COLUMN "cover";
  ALTER TABLE "course_topics" DROP COLUMN "cover";
  ALTER TABLE "software" DROP COLUMN "cover";
  DROP TYPE "public"."enum_courses_cover";
  DROP TYPE "public"."enum_course_topics_cover";
  DROP TYPE "public"."enum_software_cover";`)
}
