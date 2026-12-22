import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Личный кабинет включён (владелец, 22.12.2026: показывать руководству, посторонних на тестовом
 * сайте нет). Дальше — переключатель в админке: «Обучение» → «Личный кабинет».
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE "cabinet_settings" SET "enabled" = true, "updated_at" = now();
    INSERT INTO "cabinet_settings" ("enabled", "updated_at", "created_at")
    SELECT true, now(), now() WHERE NOT EXISTS (SELECT 1 FROM "cabinet_settings");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE "cabinet_settings" SET "enabled" = false;`)
}
