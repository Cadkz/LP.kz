import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_cart_drafts_state" AS ENUM('open', 'reminded', 'ordered');
  CREATE TYPE "public"."enum_cart_drafts_mode" AS ENUM('demo', 'live');
  CREATE TYPE "public"."enum_cart_drafts_mail" AS ENUM('sent', 'failed', 'none', 'off');
  CREATE TYPE "public"."enum_cart_drafts_buyer_type" AS ENUM('person', 'company');
  CREATE TYPE "public"."enum_promo_codes_kind" AS ENUM('percent', 'amount');
  ALTER TYPE "public"."enum_course_requests_kind" ADD VALUE 'program';
  CREATE TABLE "cart_drafts" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"state" "enum_cart_drafts_state" DEFAULT 'open' NOT NULL,
  	"mode" "enum_cart_drafts_mode",
  	"order_id" integer,
  	"reminded_at" timestamp(3) with time zone,
  	"mail" "enum_cart_drafts_mail",
  	"phone" varchar NOT NULL,
  	"name" varchar,
  	"email" varchar,
  	"courses" varchar,
  	"total" numeric,
  	"buyer_type" "enum_cart_drafts_buyer_type",
  	"promo" varchar,
  	"token" varchar NOT NULL,
  	"entries" jsonb,
  	"page" varchar,
  	"client_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "promo_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"code" varchar NOT NULL,
  	"active" boolean DEFAULT true,
  	"kind" "enum_promo_codes_kind" DEFAULT 'percent' NOT NULL,
  	"value" numeric NOT NULL,
  	"valid_from" timestamp(3) with time zone,
  	"valid_until" timestamp(3) with time zone,
  	"max_uses" numeric,
  	"uses" numeric DEFAULT 0,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "promo_codes_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"courses_id" integer
  );
  
  CREATE TABLE "sales_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"summary_enabled" boolean DEFAULT true,
  	"summary_emails" varchar,
  	"abandoned_enabled" boolean DEFAULT true,
  	"abandoned_minutes" numeric DEFAULT 60,
  	"abandoned_unpaid" boolean DEFAULT true,
  	"reminders_enabled" boolean DEFAULT true,
  	"analytics_metrika" varchar,
  	"analytics_ga4" varchar,
  	"analytics_meta" varchar,
  	"service_last_tick_at" timestamp(3) with time zone,
  	"service_last_tick_result" varchar,
  	"service_summary_day" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "orders" ALTER COLUMN "buyer_email" DROP NOT NULL;
  ALTER TABLE "courses" ALTER COLUMN "pay_now" SET DEFAULT true;
  ALTER TABLE "orders" ADD COLUMN "promo_code" varchar;
  ALTER TABLE "orders" ADD COLUMN "promo_discount" numeric;
  ALTER TABLE "orders" ADD COLUMN "pay_reminder_at" timestamp(3) with time zone;
  ALTER TABLE "orders" ADD COLUMN "reminders" jsonb;
  ALTER TABLE "launches" ADD COLUMN "early_price" numeric;
  ALTER TABLE "launches" ADD COLUMN "early_until" timestamp(3) with time zone;
  ALTER TABLE "launches" ADD COLUMN "seats_free" numeric;
  ALTER TABLE "launches" ADD COLUMN "lesson_link" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "cart_drafts_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "promo_codes_id" integer;
  ALTER TABLE "cart_drafts" ADD CONSTRAINT "cart_drafts_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "promo_codes_rels" ADD CONSTRAINT "promo_codes_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."promo_codes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "promo_codes_rels" ADD CONSTRAINT "promo_codes_rels_courses_fk" FOREIGN KEY ("courses_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "cart_drafts_order_idx" ON "cart_drafts" USING btree ("order_id");
  CREATE INDEX "cart_drafts_phone_idx" ON "cart_drafts" USING btree ("phone");
  CREATE UNIQUE INDEX "cart_drafts_token_idx" ON "cart_drafts" USING btree ("token");
  CREATE INDEX "cart_drafts_updated_at_idx" ON "cart_drafts" USING btree ("updated_at");
  CREATE INDEX "cart_drafts_created_at_idx" ON "cart_drafts" USING btree ("created_at");
  CREATE UNIQUE INDEX "promo_codes_code_idx" ON "promo_codes" USING btree ("code");
  CREATE INDEX "promo_codes_updated_at_idx" ON "promo_codes" USING btree ("updated_at");
  CREATE INDEX "promo_codes_created_at_idx" ON "promo_codes" USING btree ("created_at");
  CREATE INDEX "promo_codes_rels_order_idx" ON "promo_codes_rels" USING btree ("order");
  CREATE INDEX "promo_codes_rels_parent_idx" ON "promo_codes_rels" USING btree ("parent_id");
  CREATE INDEX "promo_codes_rels_path_idx" ON "promo_codes_rels" USING btree ("path");
  CREATE INDEX "promo_codes_rels_courses_id_idx" ON "promo_codes_rels" USING btree ("courses_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cart_drafts_fk" FOREIGN KEY ("cart_drafts_id") REFERENCES "public"."cart_drafts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_promo_codes_fk" FOREIGN KEY ("promo_codes_id") REFERENCES "public"."promo_codes"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "orders_promo_code_idx" ON "orders" USING btree ("promo_code");
  CREATE INDEX "payload_locked_documents_rels_cart_drafts_id_idx" ON "payload_locked_documents_rels" USING btree ("cart_drafts_id");
  CREATE INDEX "payload_locked_documents_rels_promo_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("promo_codes_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "cart_drafts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "promo_codes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "promo_codes_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sales_settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "cart_drafts" CASCADE;
  DROP TABLE "promo_codes" CASCADE;
  DROP TABLE "promo_codes_rels" CASCADE;
  DROP TABLE "sales_settings" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_cart_drafts_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_promo_codes_fk";
  
  ALTER TABLE "course_requests" ALTER COLUMN "kind" SET DATA TYPE text;
  DROP TYPE "public"."enum_course_requests_kind";
  CREATE TYPE "public"."enum_course_requests_kind" AS ENUM('signup', 'reserve', 'corporate', 'question');
  ALTER TABLE "course_requests" ALTER COLUMN "kind" SET DATA TYPE "public"."enum_course_requests_kind" USING "kind"::"public"."enum_course_requests_kind";
  DROP INDEX "orders_promo_code_idx";
  DROP INDEX "payload_locked_documents_rels_cart_drafts_id_idx";
  DROP INDEX "payload_locked_documents_rels_promo_codes_id_idx";
  ALTER TABLE "orders" ALTER COLUMN "buyer_email" SET NOT NULL;
  ALTER TABLE "courses" ALTER COLUMN "pay_now" SET DEFAULT false;
  ALTER TABLE "orders" DROP COLUMN "promo_code";
  ALTER TABLE "orders" DROP COLUMN "promo_discount";
  ALTER TABLE "orders" DROP COLUMN "pay_reminder_at";
  ALTER TABLE "orders" DROP COLUMN "reminders";
  ALTER TABLE "launches" DROP COLUMN "early_price";
  ALTER TABLE "launches" DROP COLUMN "early_until";
  ALTER TABLE "launches" DROP COLUMN "seats_free";
  ALTER TABLE "launches" DROP COLUMN "lesson_link";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "cart_drafts_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "promo_codes_id";
  DROP TYPE "public"."enum_cart_drafts_state";
  DROP TYPE "public"."enum_cart_drafts_mode";
  DROP TYPE "public"."enum_cart_drafts_mail";
  DROP TYPE "public"."enum_cart_drafts_buyer_type";
  DROP TYPE "public"."enum_promo_codes_kind";`)
}
