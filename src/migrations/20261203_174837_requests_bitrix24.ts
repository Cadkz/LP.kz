import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_course_requests_kind" AS ENUM('signup', 'reserve', 'corporate', 'question');
  CREATE TYPE "public"."enum_course_requests_mode" AS ENUM('demo', 'live');
  CREATE TYPE "public"."enum_course_subscriptions_status" AS ENUM('waiting', 'opened', 'cancelled');
  CREATE TYPE "public"."enum_course_subscriptions_mail" AS ENUM('pending', 'sent', 'failed', 'off');
  CREATE TYPE "public"."enum_course_subscriptions_task" AS ENUM('pending', 'sent', 'failed', 'off');
  CREATE TYPE "public"."enum_crm_deliveries_state" AS ENUM('pending', 'processing', 'not-sent-demo', 'sent', 'failed', 'dead');
  CREATE TABLE "course_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"number" varchar NOT NULL,
  	"kind" "enum_course_requests_kind" NOT NULL,
  	"mode" "enum_course_requests_mode" NOT NULL,
  	"course_id" integer,
  	"launch_id" integer,
  	"course_title" varchar,
  	"launch_text" varchar,
  	"seats" numeric,
  	"contact_name" varchar NOT NULL,
  	"contact_phone" varchar NOT NULL,
  	"contact_email" varchar,
  	"company" varchar,
  	"comment" varchar,
  	"button" varchar,
  	"page" varchar,
  	"consent_accepted" boolean,
  	"consent_at" timestamp(3) with time zone,
  	"consent_version" varchar,
  	"consent_text" varchar,
  	"idempotency_key" varchar NOT NULL,
  	"client_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "course_subscriptions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_course_subscriptions_status" DEFAULT 'waiting' NOT NULL,
  	"course_id" integer,
  	"launch_id" integer,
  	"request_id" integer,
  	"email" varchar NOT NULL,
  	"name" varchar NOT NULL,
  	"phone" varchar NOT NULL,
  	"opened_at" timestamp(3) with time zone,
  	"opened_launch_id" integer,
  	"mail" "enum_course_subscriptions_mail",
  	"mail_tries" numeric,
  	"task" "enum_course_subscriptions_task",
  	"task_tries" numeric,
  	"last_error" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "crm_deliveries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"idempotency_key" varchar NOT NULL,
  	"request_id" integer,
  	"state" "enum_crm_deliveries_state" DEFAULT 'pending' NOT NULL,
  	"attempts" numeric DEFAULT 0,
  	"next_attempt_at" timestamp(3) with time zone,
  	"ambiguous" boolean,
  	"last_error" varchar,
  	"external_id" varchar,
  	"snapshot" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "course_requests_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "course_subscriptions_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "crm_deliveries_id" integer;
  ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_requests" ADD CONSTRAINT "course_requests_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_subscriptions" ADD CONSTRAINT "course_subscriptions_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_subscriptions" ADD CONSTRAINT "course_subscriptions_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_subscriptions" ADD CONSTRAINT "course_subscriptions_request_id_course_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."course_requests"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_subscriptions" ADD CONSTRAINT "course_subscriptions_opened_launch_id_launches_id_fk" FOREIGN KEY ("opened_launch_id") REFERENCES "public"."launches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "crm_deliveries" ADD CONSTRAINT "crm_deliveries_request_id_course_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."course_requests"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "course_requests_number_idx" ON "course_requests" USING btree ("number");
  CREATE INDEX "course_requests_course_idx" ON "course_requests" USING btree ("course_id");
  CREATE INDEX "course_requests_launch_idx" ON "course_requests" USING btree ("launch_id");
  CREATE UNIQUE INDEX "course_requests_idempotency_key_idx" ON "course_requests" USING btree ("idempotency_key");
  CREATE INDEX "course_requests_updated_at_idx" ON "course_requests" USING btree ("updated_at");
  CREATE INDEX "course_requests_created_at_idx" ON "course_requests" USING btree ("created_at");
  CREATE INDEX "course_subscriptions_status_idx" ON "course_subscriptions" USING btree ("status");
  CREATE INDEX "course_subscriptions_course_idx" ON "course_subscriptions" USING btree ("course_id");
  CREATE INDEX "course_subscriptions_launch_idx" ON "course_subscriptions" USING btree ("launch_id");
  CREATE INDEX "course_subscriptions_request_idx" ON "course_subscriptions" USING btree ("request_id");
  CREATE INDEX "course_subscriptions_opened_launch_idx" ON "course_subscriptions" USING btree ("opened_launch_id");
  CREATE INDEX "course_subscriptions_updated_at_idx" ON "course_subscriptions" USING btree ("updated_at");
  CREATE INDEX "course_subscriptions_created_at_idx" ON "course_subscriptions" USING btree ("created_at");
  CREATE UNIQUE INDEX "crm_deliveries_idempotency_key_idx" ON "crm_deliveries" USING btree ("idempotency_key");
  CREATE INDEX "crm_deliveries_request_idx" ON "crm_deliveries" USING btree ("request_id");
  CREATE INDEX "crm_deliveries_state_idx" ON "crm_deliveries" USING btree ("state");
  CREATE INDEX "crm_deliveries_updated_at_idx" ON "crm_deliveries" USING btree ("updated_at");
  CREATE INDEX "crm_deliveries_created_at_idx" ON "crm_deliveries" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_course_requests_fk" FOREIGN KEY ("course_requests_id") REFERENCES "public"."course_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_course_subscriptions_fk" FOREIGN KEY ("course_subscriptions_id") REFERENCES "public"."course_subscriptions"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_crm_deliveries_fk" FOREIGN KEY ("crm_deliveries_id") REFERENCES "public"."crm_deliveries"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_course_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("course_requests_id");
  CREATE INDEX "payload_locked_documents_rels_course_subscriptions_id_idx" ON "payload_locked_documents_rels" USING btree ("course_subscriptions_id");
  CREATE INDEX "payload_locked_documents_rels_crm_deliveries_id_idx" ON "payload_locked_documents_rels" USING btree ("crm_deliveries_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "course_requests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_subscriptions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "crm_deliveries" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "course_requests" CASCADE;
  DROP TABLE "course_subscriptions" CASCADE;
  DROP TABLE "crm_deliveries" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_course_requests_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_course_subscriptions_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_crm_deliveries_fk";
  
  DROP INDEX "payload_locked_documents_rels_course_requests_id_idx";
  DROP INDEX "payload_locked_documents_rels_course_subscriptions_id_idx";
  DROP INDEX "payload_locked_documents_rels_crm_deliveries_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "course_requests_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "course_subscriptions_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "crm_deliveries_id";
  DROP TYPE "public"."enum_course_requests_kind";
  DROP TYPE "public"."enum_course_requests_mode";
  DROP TYPE "public"."enum_course_subscriptions_status";
  DROP TYPE "public"."enum_course_subscriptions_mail";
  DROP TYPE "public"."enum_course_subscriptions_task";
  DROP TYPE "public"."enum_crm_deliveries_state";`)
}
