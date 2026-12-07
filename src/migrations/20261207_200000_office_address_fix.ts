import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { OFFICE_ADDRESS } from '../domain/officeAddress.mjs'

/**
 * Исправление ошибки 07.12.2026: первая версия `20261207_190000_office_address` поставила
 * фактическим адресом ул. Пушкина, 6/1 (офис cad.kz). Центр — на пр. Абылай-хана, 27.
 * Возвращаем: «Контакты и подвал» и фактический адрес в реквизитах и оферте как было до замены.
 * «ул. Пушкина, д. 6/1» с пробелом после «д.» — только наша замена; юридический адрес
 * («д.6/1, ВП-1») не трогаем.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    UPDATE "site_settings_locales" SET "address" = ${OFFICE_ADDRESS}
    WHERE "address" = 'г. Астана, ул. Пушкина, д. 6/1'`)
  await db.execute(sql`
    UPDATE "pages_locales" pl SET "body" = replace(pl."body",
      'район Байконур, ул. Пушкина, д. 6/1', 'район Байконур, пр.Абылай-хана, 27, 2 этаж')
    FROM "pages" p WHERE p."id" = pl."_parent_id" AND p."slug" = 'requisites'
      AND pl."body" LIKE '%район Байконур, ул. Пушкина, д. 6/1%'`)
  await db.execute(sql`
    UPDATE "pages_locales" pl SET "body" = replace(pl."body",
      'Астана, ул. Пушкина, д. 6/1', 'Астана , пр.Абылай-хана, 27')
    FROM "pages" p WHERE p."id" = pl."_parent_id" AND p."slug" = 'oferta'
      AND pl."body" LIKE '%Астана, ул. Пушкина, д. 6/1%'`)
}

export async function down(_args: MigrateDownArgs): Promise<void> {}
