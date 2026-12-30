import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Тренер больше не ведёт курсы (ответ центра, 30.12.2026): карточка выключена, запись остаётся в админке. */
const SLUG = 'stepin-kirill'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`update trainers set status = 'draft' where slug = ${SLUG}`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`update trainers set status = 'published' where slug = ${SLUG}`)
}
