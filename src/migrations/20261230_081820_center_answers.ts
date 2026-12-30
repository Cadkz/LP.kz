import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Поля под ответы центра. Новое значение НДС ставят данные следующей миграции: в той же транзакции Postgres
 * пользоваться им не даёт.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_invoice_settings_vat" ADD VALUE 'included' BEFORE 'none';
  ALTER TABLE "invoice_settings" ALTER COLUMN "address" SET DEFAULT 'Республика Казахстан, 010000, г. Астана, район Байқоңыр, ул. Пушкина, 6/1, ВП-1';
  ALTER TABLE "invoice_settings" ALTER COLUMN "knp" SET DEFAULT '859';
  ALTER TABLE "courses_locales" ADD COLUMN "leader" varchar;
  ALTER TABLE "companies_page_locales" ADD COLUMN "clients" varchar;
  ALTER TABLE "course_page_locales" ADD COLUMN "certificate_text_autodesk" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "invoice_settings" ALTER COLUMN "vat" SET DATA TYPE text;
  ALTER TABLE "invoice_settings" ALTER COLUMN "vat" SET DEFAULT 'none'::text;
  DROP TYPE "public"."enum_invoice_settings_vat";
  CREATE TYPE "public"."enum_invoice_settings_vat" AS ENUM('none', '16');
  ALTER TABLE "invoice_settings" ALTER COLUMN "vat" SET DEFAULT 'none'::"public"."enum_invoice_settings_vat";
  ALTER TABLE "invoice_settings" ALTER COLUMN "vat" SET DATA TYPE "public"."enum_invoice_settings_vat" USING "vat"::"public"."enum_invoice_settings_vat";
  ALTER TABLE "invoice_settings" ALTER COLUMN "address" SET DEFAULT 'Республика Казахстан, 010000, г. Астана, район Байконур, ул. Пушкина, д. 6/1, ВП-1';
  ALTER TABLE "invoice_settings" ALTER COLUMN "knp" DROP DEFAULT;
  ALTER TABLE "courses_locales" DROP COLUMN "leader";
  ALTER TABLE "companies_page_locales" DROP COLUMN "clients";
  ALTER TABLE "course_page_locales" DROP COLUMN "certificate_text_autodesk";`)
}
