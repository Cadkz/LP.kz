import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_order_payments_place" AS ENUM('leave', 'keep', 'again');
  CREATE TYPE "public"."enum_client_notices_kind" AS ENUM('move', 'cancel', 'restore', 'transfer', 'refund');
  CREATE TYPE "public"."enum_client_notices_state" AS ENUM('sending', 'sent', 'failed', 'skipped');
  ALTER TYPE "public"."enum_order_payments_what" ADD VALUE 'refund';
  ALTER TYPE "public"."enum_order_payments_method" ADD VALUE 'card';
  CREATE TABLE "client_notices" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"subject" varchar,
  	"kind" "enum_client_notices_kind" NOT NULL,
  	"state" "enum_client_notices_state" NOT NULL,
  	"sent_at" timestamp(3) with time zone,
  	"by_name" varchar,
  	"name" varchar,
  	"email" varchar,
  	"order_id" integer,
  	"launch_id" integer,
  	"text" varchar,
  	"key" varchar NOT NULL,
  	"person" varchar,
  	"version" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "orders_items" ADD COLUMN "refused_at" timestamp(3) with time zone;
  ALTER TABLE "orders" ADD COLUMN "transfers" jsonb;
  ALTER TABLE "order_payments" ADD COLUMN "reason" varchar;
  ALTER TABLE "order_payments" ADD COLUMN "place" "enum_order_payments_place";
  ALTER TABLE "order_payments" ADD COLUMN "waived" numeric;
  ALTER TABLE "order_payments" ADD COLUMN "refused_items" jsonb;
  ALTER TABLE "payments" ADD COLUMN "refunded_amount" numeric;
  ALTER TABLE "launches" ADD COLUMN "changes" jsonb;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "client_notices_id" integer;
  ALTER TABLE "client_notices" ADD CONSTRAINT "client_notices_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "client_notices" ADD CONSTRAINT "client_notices_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "client_notices_state_idx" ON "client_notices" USING btree ("state");
  CREATE INDEX "client_notices_order_idx" ON "client_notices" USING btree ("order_id");
  CREATE INDEX "client_notices_launch_idx" ON "client_notices" USING btree ("launch_id");
  CREATE UNIQUE INDEX "client_notices_key_idx" ON "client_notices" USING btree ("key");
  CREATE INDEX "client_notices_updated_at_idx" ON "client_notices" USING btree ("updated_at");
  CREATE INDEX "client_notices_created_at_idx" ON "client_notices" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_client_notices_fk" FOREIGN KEY ("client_notices_id") REFERENCES "public"."client_notices"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_client_notices_id_idx" ON "payload_locked_documents_rels" USING btree ("client_notices_id");`)
  // Списку заказов — новые колонки «Курс» и «Телефон» (№ 44): у кого набор колонок сохранён, он перекрыл бы
  // их. Отбор и число строк у сотрудников не меняются.
  await db.execute(sql`
    update "payload_preferences" set "value" = "value" - 'columns'
    where "key" = 'collection-orders' and jsonb_typeof("value") = 'object'`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "client_notices" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "client_notices" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_client_notices_fk";
  
  ALTER TABLE "order_payments" ALTER COLUMN "what" SET DATA TYPE text;
  DROP TYPE "public"."enum_order_payments_what";
  CREATE TYPE "public"."enum_order_payments_what" AS ENUM('booking', 'full', 'other');
  ALTER TABLE "order_payments" ALTER COLUMN "what" SET DATA TYPE "public"."enum_order_payments_what" USING "what"::"public"."enum_order_payments_what";
  ALTER TABLE "order_payments" ALTER COLUMN "method" SET DATA TYPE text;
  DROP TYPE "public"."enum_order_payments_method";
  CREATE TYPE "public"."enum_order_payments_method" AS ENUM('kaspi', 'kaspi-credit', 'invoice', 'bonus');
  ALTER TABLE "order_payments" ALTER COLUMN "method" SET DATA TYPE "public"."enum_order_payments_method" USING "method"::"public"."enum_order_payments_method";
  DROP INDEX "payload_locked_documents_rels_client_notices_id_idx";
  ALTER TABLE "orders_items" DROP COLUMN "refused_at";
  ALTER TABLE "orders" DROP COLUMN "transfers";
  ALTER TABLE "order_payments" DROP COLUMN "reason";
  ALTER TABLE "order_payments" DROP COLUMN "place";
  ALTER TABLE "order_payments" DROP COLUMN "waived";
  ALTER TABLE "order_payments" DROP COLUMN "refused_items";
  ALTER TABLE "payments" DROP COLUMN "refunded_amount";
  ALTER TABLE "launches" DROP COLUMN "changes";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "client_notices_id";
  DROP TYPE "public"."enum_order_payments_place";
  DROP TYPE "public"."enum_client_notices_kind";
  DROP TYPE "public"."enum_client_notices_state";`)
}
