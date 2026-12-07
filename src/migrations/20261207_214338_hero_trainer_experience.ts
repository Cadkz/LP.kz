import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trainers_locales" ADD COLUMN "experience" varchar;
  ALTER TABLE "home_page_locales" ADD COLUMN "hero_title" varchar;
  ALTER TABLE "home_page_locales" ADD COLUMN "hero_lead" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trainers_locales" DROP COLUMN "experience";
  ALTER TABLE "home_page_locales" DROP COLUMN "hero_title";
  ALTER TABLE "home_page_locales" DROP COLUMN "hero_lead";`)
}
