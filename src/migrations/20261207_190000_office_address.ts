import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { OFFICE_ADDRESS, OLD_ADDRESS_PATTERN } from '../domain/officeAddress.mjs'

/**
 * Адрес учебного центра (владелец 07.12.2026): ул. Пушкина, 6/1 — тот же офис, что CAD.kz.
 * 1) «Контакты и подвал»: адрес и часы — только если пусто (ручной ввод в админке главнее),
 *    старый адрес на Абылай-хана — заменить.
 * 2) Тексты страниц (реквизиты, оферта): «пр. Абылай-хана, 27, 2 этаж» → «ул. Пушкина, д. 6/1».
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
    WHERE "_locale" = 'ru' AND (
      "address" IS NULL OR btrim("address") = '' OR "address" ~* 'Абылай'
    )`)
  await db.execute(sql`
    UPDATE "site_settings_locales" SET "hours" = ${HOURS}
    WHERE "_locale" = 'ru' AND ("hours" IS NULL OR btrim("hours") = '')`)
  await db.execute(sql`
    UPDATE "pages_locales" SET
      "body" = regexp_replace(
        regexp_replace("body", ${OLD_ADDRESS_PATTERN}, 'ул. Пушкина, д. 6/1', 'g'),
        'Астана\\s+,', 'Астана,', 'g'
      )
    WHERE "body" ~ ${OLD_ADDRESS_PATTERN}`)
}

/** Откат ничего не возвращает: старый адрес неверный, а поля могли поправить вручную. */
export async function down(_args: MigrateDownArgs): Promise<void> {}
