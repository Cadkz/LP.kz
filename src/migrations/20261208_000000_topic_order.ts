import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Порядок «Тем курсов» (замечание владельца 08.12.2026: в «Выберите направление» первым шёл 1С,
 * а это не главное направление). Разово расставляет «Порядок» 10, 20, 30… по числу курсов темы
 * (больше курсов — раньше), темы 1С — в конец. Дальше порядок снова задаётся в админке.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    WITH ranked AS (
      SELECT t."id",
        row_number() OVER (
          ORDER BY
            (coalesce(l."title", '') ~* '1[СC]') ASC,
            (SELECT count(*) FROM "courses_rels" r WHERE r."course_topics_id" = t."id") DESC,
            t."order" ASC,
            t."id" ASC
        ) AS rank
      FROM "course_topics" t
      LEFT JOIN "course_topics_locales" l ON l."_parent_id" = t."id" AND l."_locale" = 'ru'
    )
    UPDATE "course_topics" t SET "order" = ranked.rank * 10
    FROM ranked WHERE ranked."id" = t."id"`)
}

export async function down(_args: MigrateDownArgs): Promise<void> {
  // Прежний порядок не хранится: откат ничего не меняет.
}
