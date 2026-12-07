import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Корзина (07.12): курсы в заказе строками, настройки рассрочки и брони, «Можно оплатить сразу»
// у курса, подписка резерва из заказа, счётчики интереса к курсам.

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_orders_items_path" AS ENUM('pay', 'confirm', 'reserve', 'request');
  CREATE TYPE "public"."enum_orders_items_mode" AS ENUM('full', 'booking');
  ALTER TYPE "public"."enum_orders_payment" ADD VALUE 'none';
  CREATE TABLE "orders_items_listeners" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "orders_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"path" "enum_orders_items_path" NOT NULL,
  	"course_id" integer,
  	"launch_id" integer,
  	"course_title" varchar NOT NULL,
  	"launch_text" varchar,
  	"seats" numeric NOT NULL,
  	"price" numeric,
  	"mode" "enum_orders_items_mode",
  	"due" numeric,
  	"rest" numeric,
  	"installment_monthly" numeric,
  	"installment_months" numeric,
  	"launch_snapshot" jsonb
  );
  
  CREATE TABLE "course_stats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"course_id" integer,
  	"day" varchar NOT NULL,
  	"views" numeric DEFAULT 0,
  	"peeks" numeric DEFAULT 0,
  	"adds" numeric DEFAULT 0,
  	"orders" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "payment_settings_installment_no_markup" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"word" varchar NOT NULL
  );
  
  CREATE TABLE "payment_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"installment_enabled" boolean DEFAULT true,
  	"installment_min_price" numeric DEFAULT 150000 NOT NULL,
  	"installment_months" numeric DEFAULT 12 NOT NULL,
  	"installment_markup" numeric DEFAULT 15.5 NOT NULL,
  	"booking_enabled" boolean DEFAULT true,
  	"booking_threshold" numeric DEFAULT 150000 NOT NULL,
  	"booking_high" numeric DEFAULT 20000 NOT NULL,
  	"booking_low" numeric DEFAULT 10000 NOT NULL,
  	"booking_cancel_days" numeric DEFAULT 5 NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "orders" ALTER COLUMN "course_title" DROP NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "launch_text" DROP NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "seats" DROP NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "price" DROP NOT NULL;
  ALTER TABLE "courses" ALTER COLUMN "installment_months" DROP DEFAULT;
  ALTER TABLE "orders" ADD COLUMN "pay_now" numeric;
  ALTER TABLE "orders" ADD COLUMN "after_confirm" numeric;
  ALTER TABLE "orders" ADD COLUMN "rest" numeric;
  ALTER TABLE "course_subscriptions" ADD COLUMN "order_id" integer;
  ALTER TABLE "courses" ADD COLUMN "pay_now" boolean DEFAULT false;
  ALTER TABLE "courses" ADD COLUMN "installment_off" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "course_stats_id" integer;
  ALTER TABLE "orders_items_listeners" ADD CONSTRAINT "orders_items_listeners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders_items" ADD CONSTRAINT "orders_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "course_stats" ADD CONSTRAINT "course_stats_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payment_settings_installment_no_markup" ADD CONSTRAINT "payment_settings_installment_no_markup_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."payment_settings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "orders_items_listeners_order_idx" ON "orders_items_listeners" USING btree ("_order");
  CREATE INDEX "orders_items_listeners_parent_id_idx" ON "orders_items_listeners" USING btree ("_parent_id");
  CREATE INDEX "orders_items_order_idx" ON "orders_items" USING btree ("_order");
  CREATE INDEX "orders_items_parent_id_idx" ON "orders_items" USING btree ("_parent_id");
  CREATE INDEX "orders_items_course_idx" ON "orders_items" USING btree ("course_id");
  CREATE INDEX "orders_items_launch_idx" ON "orders_items" USING btree ("launch_id");
  CREATE INDEX "course_stats_course_idx" ON "course_stats" USING btree ("course_id");
  CREATE INDEX "course_stats_day_idx" ON "course_stats" USING btree ("day");
  CREATE INDEX "course_stats_updated_at_idx" ON "course_stats" USING btree ("updated_at");
  CREATE INDEX "course_stats_created_at_idx" ON "course_stats" USING btree ("created_at");
  CREATE UNIQUE INDEX "course_day_idx" ON "course_stats" USING btree ("course_id","day");
  CREATE INDEX "payment_settings_installment_no_markup_order_idx" ON "payment_settings_installment_no_markup" USING btree ("_order");
  CREATE INDEX "payment_settings_installment_no_markup_parent_id_idx" ON "payment_settings_installment_no_markup" USING btree ("_parent_id");
  ALTER TABLE "course_subscriptions" ADD CONSTRAINT "course_subscriptions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_course_stats_fk" FOREIGN KEY ("course_stats_id") REFERENCES "public"."course_stats"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "course_subscriptions_order_idx" ON "course_subscriptions" USING btree ("order_id");
  CREATE INDEX "payload_locked_documents_rels_course_stats_id_idx" ON "payload_locked_documents_rels" USING btree ("course_stats_id");
  -- Рассрочка курса теперь по общим настройкам («Оплата: рассрочка и бронь»), у курса — только
  -- свой срок (акция). Прежний срок 12 мес. по умолчанию стоял у всех курсов — он равен общему,
  -- поэтому убираем его: иначе смена общего срока в настройках на такие курсы не подействует.
  UPDATE "courses" SET "installment_months" = NULL
    WHERE "installment_enabled" IS NOT TRUE OR "installment_months" = 12;
  ALTER TABLE "courses" DROP COLUMN "installment_enabled";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "orders_items_listeners" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payment_settings_installment_no_markup" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "payment_settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "orders_items_listeners" CASCADE;
  DROP TABLE "orders_items" CASCADE;
  DROP TABLE "course_stats" CASCADE;
  DROP TABLE "payment_settings_installment_no_markup" CASCADE;
  DROP TABLE "payment_settings" CASCADE;
  ALTER TABLE "course_subscriptions" DROP CONSTRAINT "course_subscriptions_order_id_orders_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_course_stats_fk";
  
  ALTER TABLE "orders" ALTER COLUMN "payment" SET DATA TYPE text;
  DROP TYPE "public"."enum_orders_payment";
  CREATE TYPE "public"."enum_orders_payment" AS ENUM('kaspi', 'kaspi-credit', 'card', 'invoice');
  ALTER TABLE "orders" ALTER COLUMN "payment" SET DATA TYPE "public"."enum_orders_payment" USING "payment"::"public"."enum_orders_payment";
  DROP INDEX "course_subscriptions_order_idx";
  DROP INDEX "payload_locked_documents_rels_course_stats_id_idx";
  ALTER TABLE "orders" ALTER COLUMN "course_title" SET NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "launch_text" SET NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "seats" SET NOT NULL;
  ALTER TABLE "orders" ALTER COLUMN "price" SET NOT NULL;
  ALTER TABLE "courses" ALTER COLUMN "installment_months" SET DEFAULT 12;
  ALTER TABLE "courses" ADD COLUMN "installment_enabled" boolean DEFAULT false;
  ALTER TABLE "orders" DROP COLUMN "pay_now";
  ALTER TABLE "orders" DROP COLUMN "after_confirm";
  ALTER TABLE "orders" DROP COLUMN "rest";
  ALTER TABLE "course_subscriptions" DROP COLUMN "order_id";
  ALTER TABLE "courses" DROP COLUMN "pay_now";
  ALTER TABLE "courses" DROP COLUMN "installment_off";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "course_stats_id";
  DROP TYPE "public"."enum_orders_items_path";
  DROP TYPE "public"."enum_orders_items_mode";`)
}
