import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { OFFICE_ADDRESS } from '../domain/officeAddress.mjs'

/**
 * Адрес и часы учебного центра в «Контакты и подвал» (владелец 07.12.2026) — только если пусто:
 * ручной ввод в админке главнее. Исправлено 07.12: сначала здесь ошибочно стоял адрес cad.kz,
 * на рабочей базе его чинит `20261207_200000_office_address_fix`.
 */
const HOURS = 'Пн–Пт, 9:00–18:00'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    INSERT INTO "site_settings" ("updated_at", "created_at")
    SELECT now(), now() WHERE NOT EXISTS (SELECT 1 FROM "site_settings")`)
  await db.execute(sql`
    INSERT INTO "site_settings_locales" ("_locale", "_parent_id")
    SELECT 'ru', s."id" FROM "site_settings" s
    WHERE NOT EXISTS (
      SELECT 1 FROM "site_settings_locales" l WHERE l."_parent_id" = s."id" AND l."_locale" = 'ru'
    )`)
  await db.execute(sql`
    UPDATE "site_settings_locales" SET "address" = ${OFFICE_ADDRESS}
    WHERE "_locale" = 'ru' AND ("address" IS NULL OR btrim("address") = '')`)
  await db.execute(sql`
    UPDATE "site_settings_locales" SET "hours" = ${HOURS}
    WHERE "_locale" = 'ru' AND ("hours" IS NULL OR btrim("hours") = '')`)
}

/** Откат ничего не стирает: поля могли поправить вручную. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
