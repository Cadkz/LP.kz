import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses_locales" ADD COLUMN "difference" varchar;
  ALTER TABLE "course_page_how_it_works_locales" ADD COLUMN "text_offline" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses_locales" DROP COLUMN "difference";
  ALTER TABLE "course_page_how_it_works_locales" DROP COLUMN "text_offline";`)
}
