import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_orders_payment_state" AS ENUM('new', 'paid', 'failed', 'mismatch', 'refunded');
  CREATE TYPE "public"."enum_payments_state" AS ENUM('new', 'paid', 'failed', 'mismatch', 'refunded');
  CREATE TYPE "public"."enum_payments_env" AS ENUM('test', 'live');
  CREATE TABLE "payments" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"invoice_id" varchar NOT NULL,
  	"order_number" varchar NOT NULL,
  	"order_id" integer,
  	"amount" numeric NOT NULL,
  	"state" "enum_payments_state" DEFAULT 'new' NOT NULL,
  	"env" "enum_payments_env" NOT NULL,
  	"bank_status" varchar,
  	"card_mask" varchar,
  	"reference" varchar,
  	"approval_code" varchar,
  	"reason" varchar,
  	"paid_at" timestamp(3) with time zone,
  	"checked_at" timestamp(3) with time zone,
  	"secret_hash" varchar NOT NULL,
  	"transaction_id" varchar,
  	"notices" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "orders" ADD COLUMN "payment_state" "enum_orders_payment_state";
  ALTER TABLE "orders" ADD COLUMN "paid_amount" numeric;
  ALTER TABLE "orders" ADD COLUMN "paid_at" timestamp(3) with time zone;
  ALTER TABLE "crm_deliveries" ADD COLUMN "payment_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "payments_id" integer;
  ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "payments_invoice_id_idx" ON "payments" USING btree ("invoice_id");
  CREATE INDEX "payments_order_idx" ON "payments" USING btree ("order_id");
  CREATE INDEX "payments_state_idx" ON "payments" USING btree ("state");
  CREATE INDEX "payments_updated_at_idx" ON "payments" USING btree ("updated_at");
  CREATE INDEX "payments_created_at_idx" ON "payments" USING btree ("created_at");
  ALTER TABLE "crm_deliveries" ADD CONSTRAINT "crm_deliveries_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_payments_fk" FOREIGN KEY ("payments_id") REFERENCES "public"."payments"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "crm_deliveries_payment_idx" ON "crm_deliveries" USING btree ("payment_id");
  CREATE INDEX "payload_locked_documents_rels_payments_id_idx" ON "payload_locked_documents_rels" USING btree ("payments_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payments" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "payments" CASCADE;
  ALTER TABLE "crm_deliveries" DROP CONSTRAINT "crm_deliveries_payment_id_payments_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_payments_fk";
  
  DROP INDEX "crm_deliveries_payment_idx";
  DROP INDEX "payload_locked_documents_rels_payments_id_idx";
  ALTER TABLE "orders" DROP COLUMN "payment_state";
  ALTER TABLE "orders" DROP COLUMN "paid_amount";
  ALTER TABLE "orders" DROP COLUMN "paid_at";
  ALTER TABLE "crm_deliveries" DROP COLUMN "payment_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "payments_id";
  DROP TYPE "public"."enum_orders_payment_state";
  DROP TYPE "public"."enum_payments_state";
  DROP TYPE "public"."enum_payments_env";`)
}
