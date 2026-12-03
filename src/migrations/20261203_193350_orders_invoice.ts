import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_orders_mode" AS ENUM('demo', 'live');
  CREATE TYPE "public"."enum_orders_payment" AS ENUM('kaspi', 'kaspi-credit', 'card', 'invoice');
  CREATE TYPE "public"."enum_orders_buyer_type" AS ENUM('person', 'company');
  CREATE TYPE "public"."enum_orders_mail" AS ENUM('sent', 'failed', 'off');
  CREATE TYPE "public"."enum_invoice_settings_vat" AS ENUM('none', '16');
  CREATE TABLE "orders_listeners" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "orders" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" varchar NOT NULL,
  	"mode" "enum_orders_mode" NOT NULL,
  	"course_id" integer,
  	"launch_id" integer,
  	"course_title" varchar NOT NULL,
  	"launch_text" varchar NOT NULL,
  	"seats" numeric NOT NULL,
  	"price" numeric NOT NULL,
  	"total" numeric NOT NULL,
  	"payment" "enum_orders_payment" NOT NULL,
  	"installment_months" numeric,
  	"installment_monthly" numeric,
  	"buyer_type" "enum_orders_buyer_type" NOT NULL,
  	"buyer_name" varchar NOT NULL,
  	"buyer_phone" varchar NOT NULL,
  	"buyer_email" varchar NOT NULL,
  	"buyer_company" varchar,
  	"buyer_bin" varchar,
  	"buyer_address" varchar,
  	"comment" varchar,
  	"page" varchar,
  	"mail" "enum_orders_mail",
  	"consent_accepted" boolean,
  	"consent_at" timestamp(3) with time zone,
  	"consent_version" varchar,
  	"consent_text" varchar,
  	"idempotency_key" varchar NOT NULL,
  	"fingerprint" varchar,
  	"launch_snapshot" jsonb,
  	"invoice_token" varchar,
  	"client_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "invoice_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"confirmed" boolean DEFAULT false,
  	"name" varchar DEFAULT 'ТОО «Лайн-Практик»' NOT NULL,
  	"bin" varchar DEFAULT '061040001127' NOT NULL,
  	"director" varchar DEFAULT 'Четверня С. С.' NOT NULL,
  	"address" varchar DEFAULT 'Республика Казахстан, 010000, г. Астана, район Байконур, ул. Пушкина, д. 6/1, ВП-1' NOT NULL,
  	"bank" varchar DEFAULT 'АО «Kaspi Bank»' NOT NULL,
  	"bik" varchar DEFAULT 'CASPKZKA' NOT NULL,
  	"iik" varchar DEFAULT 'KZ40722S000008434533' NOT NULL,
  	"kbe" varchar DEFAULT '17' NOT NULL,
  	"knp" varchar,
  	"vat" "enum_invoice_settings_vat" DEFAULT 'none' NOT NULL,
  	"note" varchar DEFAULT 'Оплата счёта означает согласие с условиями договора публичной оферты (l-p.kz). Место в группе закрепляется после поступления оплаты.',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "crm_deliveries" ADD COLUMN "order_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "orders_id" integer;
  ALTER TABLE "orders_listeners" ADD CONSTRAINT "orders_listeners_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "orders" ADD CONSTRAINT "orders_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "orders_listeners_order_idx" ON "orders_listeners" USING btree ("_order");
  CREATE INDEX "orders_listeners_parent_id_idx" ON "orders_listeners" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "orders_number_idx" ON "orders" USING btree ("number");
  CREATE INDEX "orders_course_idx" ON "orders" USING btree ("course_id");
  CREATE INDEX "orders_launch_idx" ON "orders" USING btree ("launch_id");
  CREATE UNIQUE INDEX "orders_idempotency_key_idx" ON "orders" USING btree ("idempotency_key");
  CREATE INDEX "orders_updated_at_idx" ON "orders" USING btree ("updated_at");
  CREATE INDEX "orders_created_at_idx" ON "orders" USING btree ("created_at");
  ALTER TABLE "crm_deliveries" ADD CONSTRAINT "crm_deliveries_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_orders_fk" FOREIGN KEY ("orders_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "crm_deliveries_order_idx" ON "crm_deliveries" USING btree ("order_id");
  CREATE INDEX "payload_locked_documents_rels_orders_id_idx" ON "payload_locked_documents_rels" USING btree ("orders_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "orders_listeners" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "orders" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "invoice_settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "orders_listeners" CASCADE;
  DROP TABLE "orders" CASCADE;
  DROP TABLE "invoice_settings" CASCADE;
  ALTER TABLE "crm_deliveries" DROP CONSTRAINT "crm_deliveries_order_id_orders_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_orders_fk";
  
  DROP INDEX "crm_deliveries_order_idx";
  DROP INDEX "payload_locked_documents_rels_orders_id_idx";
  ALTER TABLE "crm_deliveries" DROP COLUMN "order_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "orders_id";
  DROP TYPE "public"."enum_orders_mode";
  DROP TYPE "public"."enum_orders_payment";
  DROP TYPE "public"."enum_orders_buyer_type";
  DROP TYPE "public"."enum_orders_mail";
  DROP TYPE "public"."enum_invoice_settings_vat";`)
}
