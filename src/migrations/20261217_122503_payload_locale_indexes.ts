import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Payload 3.96: индексы таблиц переводов по родителю. Только новые индексы, данные не меняются. */

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE INDEX "courses_audience_locales_parent_id_idx" ON "courses_audience_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_skills_locales_parent_id_idx" ON "courses_skills_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_faq_locales_parent_id_idx" ON "courses_faq_locales" USING btree ("_parent_id");
  CREATE INDEX "courses_locales_parent_id_idx" ON "courses_locales" USING btree ("_parent_id");
  CREATE INDEX "trainers_locales_parent_id_idx" ON "trainers_locales" USING btree ("_parent_id");
  CREATE INDEX "course_topics_locales_parent_id_idx" ON "course_topics_locales" USING btree ("_parent_id");
  CREATE INDEX "software_locales_parent_id_idx" ON "software_locales" USING btree ("_parent_id");
  CREATE INDEX "publications_locales_parent_id_idx" ON "publications_locales" USING btree ("_parent_id");
  CREATE INDEX "pages_locales_parent_id_idx" ON "pages_locales" USING btree ("_parent_id");
  CREATE INDEX "site_settings_phones_locales_parent_id_idx" ON "site_settings_phones_locales" USING btree ("_parent_id");
  CREATE INDEX "site_settings_locales_parent_id_idx" ON "site_settings_locales" USING btree ("_parent_id");
  CREATE INDEX "home_page_stats_locales_parent_id_idx" ON "home_page_stats_locales" USING btree ("_parent_id");
  CREATE INDEX "home_page_corporate_points_locales_parent_id_idx" ON "home_page_corporate_points_locales" USING btree ("_parent_id");
  CREATE INDEX "home_page_locales_parent_id_idx" ON "home_page_locales" USING btree ("_parent_id");
  CREATE INDEX "course_page_how_it_works_locales_parent_id_idx" ON "course_page_how_it_works_locales" USING btree ("_parent_id");
  CREATE INDEX "course_page_faq_locales_parent_id_idx" ON "course_page_faq_locales" USING btree ("_parent_id");
  CREATE INDEX "course_page_locales_parent_id_idx" ON "course_page_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "courses_audience_locales_parent_id_idx";
  DROP INDEX "courses_skills_locales_parent_id_idx";
  DROP INDEX "courses_faq_locales_parent_id_idx";
  DROP INDEX "courses_locales_parent_id_idx";
  DROP INDEX "trainers_locales_parent_id_idx";
  DROP INDEX "course_topics_locales_parent_id_idx";
  DROP INDEX "software_locales_parent_id_idx";
  DROP INDEX "publications_locales_parent_id_idx";
  DROP INDEX "pages_locales_parent_id_idx";
  DROP INDEX "site_settings_phones_locales_parent_id_idx";
  DROP INDEX "site_settings_locales_parent_id_idx";
  DROP INDEX "home_page_stats_locales_parent_id_idx";
  DROP INDEX "home_page_corporate_points_locales_parent_id_idx";
  DROP INDEX "home_page_locales_parent_id_idx";
  DROP INDEX "course_page_how_it_works_locales_parent_id_idx";
  DROP INDEX "course_page_faq_locales_parent_id_idx";
  DROP INDEX "course_page_locales_parent_id_idx";`)
}
