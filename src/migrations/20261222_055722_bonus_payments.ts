import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_order_payments_method" ADD VALUE 'bonus';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "order_payments" ALTER COLUMN "method" SET DATA TYPE text;
  DROP TYPE "public"."enum_order_payments_method";
  CREATE TYPE "public"."enum_order_payments_method" AS ENUM('kaspi', 'kaspi-credit', 'invoice');
  ALTER TABLE "order_payments" ALTER COLUMN "method" SET DATA TYPE "public"."enum_order_payments_method" USING "method"::"public"."enum_order_payments_method";`)
}
