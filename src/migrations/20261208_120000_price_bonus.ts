import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Цена с наценкой рассрочки и бонусы (решение владельца 08.12.2026): у заказа и строк заказа —
 * «Бонусы клиенту, ₸» (оплата без рассрочки). Бронь — 20 000 ₸ у всех курсов: «Бронь у остальных»
 * в настройках оплаты поднимается до 20 000 ₸, если там стояло прежнее 10 000 ₸.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "orders_items" ADD COLUMN IF NOT EXISTS "bonus" numeric;
    ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "bonus" numeric;
    ALTER TABLE "payment_settings" ALTER COLUMN "booking_low" SET DEFAULT 20000;
    UPDATE "payment_settings" SET "booking_low" = 20000 WHERE "booking_low" = 10000;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "orders_items" DROP COLUMN IF EXISTS "bonus";
    ALTER TABLE "orders" DROP COLUMN IF EXISTS "bonus";
    ALTER TABLE "payment_settings" ALTER COLUMN "booking_low" SET DEFAULT 10000;`)
}
