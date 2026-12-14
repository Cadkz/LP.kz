import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Оплата на сайте сразу — у всех курсов (владелец 14.12.2026, аудит пути покупки): галочка
 * «Можно оплатить сразу» ставится всем курсам и по умолчанию у новых. Снять её у отдельного
 * курса по-прежнему можно в админке. Откат возвращает только значение по умолчанию: какие
 * галочки стояли до миграции, не сохраняется.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "courses" ALTER COLUMN "pay_now" SET DEFAULT true;
    UPDATE "courses" SET "pay_now" = true;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "courses" ALTER COLUMN "pay_now" SET DEFAULT false;`)
}
