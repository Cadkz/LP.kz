import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Рассрочка, наценка и бонусы — на всех курсах (владелец 08.12.2026, день 5): порог «от 150 000 ₸»
 * снимается (0), исключения Revit / Civil 3D удаляются. Отключить у отдельного курса по-прежнему
 * можно галочкой в самом курсе.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    DELETE FROM "payment_settings_installment_no_markup";
    ALTER TABLE "payment_settings" ALTER COLUMN "installment_min_price" SET DEFAULT 0;
    UPDATE "payment_settings" SET "installment_min_price" = 0;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payment_settings" ALTER COLUMN "installment_min_price" SET DEFAULT 150000;`)
}
