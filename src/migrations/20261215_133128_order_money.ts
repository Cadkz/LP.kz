import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_orders_money_state" AS ENUM('waiting', 'card', 'check', 'partial', 'paid', 'refunded', 'closed', 'none');
  CREATE TYPE "public"."enum_order_payments_what" AS ENUM('booking', 'full', 'other');
  CREATE TYPE "public"."enum_order_payments_method" AS ENUM('kaspi', 'kaspi-credit', 'invoice');
  CREATE TYPE "public"."enum_order_payments_state" AS ENUM('active', 'cancelled');
  CREATE TYPE "public"."enum_order_payments_mail" AS ENUM('sent', 'failed', 'off');
  CREATE TYPE "public"."enum_order_payments_cancel_kind" AS ENUM('mistake', 'refund');
  ALTER TYPE "public"."enum_users_role" ADD VALUE 'manager';
  CREATE TABLE "order_payments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order_number" varchar NOT NULL,
  	"order_id" integer,
  	"amount" numeric NOT NULL,
  	"what" "enum_order_payments_what" NOT NULL,
  	"method" "enum_order_payments_method" NOT NULL,
  	"state" "enum_order_payments_state" DEFAULT 'active' NOT NULL,
  	"mail" "enum_order_payments_mail",
  	"marked_by_id" integer,
  	"marked_by_name" varchar NOT NULL,
  	"cancel_kind" "enum_order_payments_cancel_kind",
  	"cancel_reason" varchar,
  	"cancelled_by_name" varchar,
  	"cancelled_at" timestamp(3) with time zone,
  	"key" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "orders" ADD COLUMN "money_state" "enum_orders_money_state";
  ALTER TABLE "orders" ADD COLUMN "received" numeric;
  ALTER TABLE "orders" ADD COLUMN "left_to_pay" numeric;
  ALTER TABLE "orders" ADD COLUMN "closed_at" timestamp(3) with time zone;
  ALTER TABLE "orders" ADD COLUMN "closed_by" varchar;
  ALTER TABLE "orders" ADD COLUMN "close_reason" varchar;
  ALTER TABLE "orders" ADD COLUMN "seats_taken" jsonb;
  ALTER TABLE "users" ADD COLUMN "can_mark_paid" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "order_payments_id" integer;
  ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "order_payments" ADD CONSTRAINT "order_payments_marked_by_id_users_id_fk" FOREIGN KEY ("marked_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "order_payments_order_idx" ON "order_payments" USING btree ("order_id");
  CREATE INDEX "order_payments_state_idx" ON "order_payments" USING btree ("state");
  CREATE INDEX "order_payments_marked_by_idx" ON "order_payments" USING btree ("marked_by_id");
  CREATE UNIQUE INDEX "order_payments_key_idx" ON "order_payments" USING btree ("key");
  CREATE INDEX "order_payments_updated_at_idx" ON "order_payments" USING btree ("updated_at");
  CREATE INDEX "order_payments_created_at_idx" ON "order_payments" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_order_payments_fk" FOREIGN KEY ("order_payments_id") REFERENCES "public"."order_payments"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "orders_money_state_idx" ON "orders" USING btree ("money_state");
  CREATE INDEX "payload_locked_documents_rels_order_payments_id_idx" ON "payload_locked_documents_rels" USING btree ("order_payments_id");`)
  // Прежние заказы: сколько пришло картой, сколько осталось и в каком состоянии — по тем же правилам,
  // что src/domain/orderMoney.mjs (отметок менеджера ещё нет). Места у оплаченных уже сняты раньше.
  await db.execute(sql`
    UPDATE "orders" SET "received" =
      CASE WHEN "payment_state" = 'paid' THEN coalesce("paid_amount", "pay_now", 0) ELSE 0 END;
    UPDATE "orders" SET
      "left_to_pay" = greatest(0, "total" - "received"),
      "seats_taken" = CASE WHEN "received" > 0 THEN '[]'::jsonb END,
      "money_state" = (CASE
        WHEN "total" <= 0 THEN 'none'
        WHEN "payment_state" = 'mismatch' OR "received" > "total" THEN 'check'
        WHEN "received" >= "total" THEN 'paid'
        WHEN "received" > 0 THEN 'partial'
        WHEN "payment_state" = 'refunded' THEN 'refunded'
        WHEN "payment" = 'card' AND "payment_state" IS NOT NULL THEN 'card'
        ELSE 'waiting'
      END)::"enum_orders_money_state";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "order_payments" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "order_payments" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_order_payments_fk";
  
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE text;
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'editor'::text;
  DROP TYPE "public"."enum_users_role";
  CREATE TYPE "public"."enum_users_role" AS ENUM('admin', 'editor');
  ALTER TABLE "users" ALTER COLUMN "role" SET DEFAULT 'editor'::"public"."enum_users_role";
  ALTER TABLE "users" ALTER COLUMN "role" SET DATA TYPE "public"."enum_users_role" USING "role"::"public"."enum_users_role";
  DROP INDEX "orders_money_state_idx";
  DROP INDEX "payload_locked_documents_rels_order_payments_id_idx";
  ALTER TABLE "orders" DROP COLUMN "money_state";
  ALTER TABLE "orders" DROP COLUMN "received";
  ALTER TABLE "orders" DROP COLUMN "left_to_pay";
  ALTER TABLE "orders" DROP COLUMN "closed_at";
  ALTER TABLE "orders" DROP COLUMN "closed_by";
  ALTER TABLE "orders" DROP COLUMN "close_reason";
  ALTER TABLE "orders" DROP COLUMN "seats_taken";
  ALTER TABLE "users" DROP COLUMN "can_mark_paid";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "order_payments_id";
  DROP TYPE "public"."enum_orders_money_state";
  DROP TYPE "public"."enum_order_payments_what";
  DROP TYPE "public"."enum_order_payments_method";
  DROP TYPE "public"."enum_order_payments_state";
  DROP TYPE "public"."enum_order_payments_mail";
  DROP TYPE "public"."enum_order_payments_cancel_kind";`)
}
