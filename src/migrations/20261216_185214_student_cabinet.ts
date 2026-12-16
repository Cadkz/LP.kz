import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_group_members_source" AS ENUM('order', 'manual');
  CREATE TABLE "study_groups_lessons" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"date" timestamp(3) with time zone,
  	"title" varchar,
  	"zoom" varchar,
  	"recording" varchar
  );
  
  CREATE TABLE "study_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"launch_id" integer NOT NULL,
  	"check_dates" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "group_members" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"group_id" integer NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar,
  	"phone" varchar,
  	"access_until" timestamp(3) with time zone,
  	"blocked" boolean DEFAULT false,
  	"source" "enum_group_members_source" DEFAULT 'manual' NOT NULL,
  	"order_id" integer,
  	"seat_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "student_codes" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"code_hash" varchar NOT NULL,
  	"attempts" numeric DEFAULT 0 NOT NULL,
  	"used_at" timestamp(3) with time zone,
  	"client_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "student_sessions" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"token_hash" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "cabinet_settings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"enabled" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "study_groups_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "group_members_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "student_codes_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "student_sessions_id" integer;
  ALTER TABLE "study_groups_lessons" ADD CONSTRAINT "study_groups_lessons_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."study_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "study_groups" ADD CONSTRAINT "study_groups_launch_id_launches_id_fk" FOREIGN KEY ("launch_id") REFERENCES "public"."launches"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "group_members" ADD CONSTRAINT "group_members_group_id_study_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."study_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "group_members" ADD CONSTRAINT "group_members_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "study_groups_lessons_order_idx" ON "study_groups_lessons" USING btree ("_order");
  CREATE INDEX "study_groups_lessons_parent_id_idx" ON "study_groups_lessons" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "study_groups_launch_idx" ON "study_groups" USING btree ("launch_id");
  CREATE INDEX "study_groups_updated_at_idx" ON "study_groups" USING btree ("updated_at");
  CREATE INDEX "study_groups_created_at_idx" ON "study_groups" USING btree ("created_at");
  CREATE INDEX "group_members_group_idx" ON "group_members" USING btree ("group_id");
  CREATE INDEX "group_members_email_idx" ON "group_members" USING btree ("email");
  CREATE INDEX "group_members_order_idx" ON "group_members" USING btree ("order_id");
  CREATE UNIQUE INDEX "group_members_seat_key_idx" ON "group_members" USING btree ("seat_key");
  CREATE INDEX "group_members_updated_at_idx" ON "group_members" USING btree ("updated_at");
  CREATE INDEX "group_members_created_at_idx" ON "group_members" USING btree ("created_at");
  CREATE INDEX "student_codes_email_idx" ON "student_codes" USING btree ("email");
  CREATE INDEX "student_codes_expires_at_idx" ON "student_codes" USING btree ("expires_at");
  CREATE INDEX "student_codes_client_hash_idx" ON "student_codes" USING btree ("client_hash");
  CREATE INDEX "student_codes_updated_at_idx" ON "student_codes" USING btree ("updated_at");
  CREATE INDEX "student_codes_created_at_idx" ON "student_codes" USING btree ("created_at");
  CREATE INDEX "student_sessions_email_idx" ON "student_sessions" USING btree ("email");
  CREATE INDEX "student_sessions_expires_at_idx" ON "student_sessions" USING btree ("expires_at");
  CREATE UNIQUE INDEX "student_sessions_token_hash_idx" ON "student_sessions" USING btree ("token_hash");
  CREATE INDEX "student_sessions_updated_at_idx" ON "student_sessions" USING btree ("updated_at");
  CREATE INDEX "student_sessions_created_at_idx" ON "student_sessions" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_study_groups_fk" FOREIGN KEY ("study_groups_id") REFERENCES "public"."study_groups"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_group_members_fk" FOREIGN KEY ("group_members_id") REFERENCES "public"."group_members"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_student_codes_fk" FOREIGN KEY ("student_codes_id") REFERENCES "public"."student_codes"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_student_sessions_fk" FOREIGN KEY ("student_sessions_id") REFERENCES "public"."student_sessions"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_study_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("study_groups_id");
  CREATE INDEX "payload_locked_documents_rels_group_members_id_idx" ON "payload_locked_documents_rels" USING btree ("group_members_id");
  CREATE INDEX "payload_locked_documents_rels_student_codes_id_idx" ON "payload_locked_documents_rels" USING btree ("student_codes_id");
  CREATE INDEX "payload_locked_documents_rels_student_sessions_id_idx" ON "payload_locked_documents_rels" USING btree ("student_sessions_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "study_groups_lessons" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "study_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "group_members" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "student_codes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "student_sessions" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "cabinet_settings" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "study_groups_lessons" CASCADE;
  DROP TABLE "study_groups" CASCADE;
  DROP TABLE "group_members" CASCADE;
  DROP TABLE "student_codes" CASCADE;
  DROP TABLE "student_sessions" CASCADE;
  DROP TABLE "cabinet_settings" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_study_groups_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_group_members_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_student_codes_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_student_sessions_fk";
  
  DROP INDEX "payload_locked_documents_rels_study_groups_id_idx";
  DROP INDEX "payload_locked_documents_rels_group_members_id_idx";
  DROP INDEX "payload_locked_documents_rels_student_codes_id_idx";
  DROP INDEX "payload_locked_documents_rels_student_sessions_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "study_groups_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "group_members_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "student_codes_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "student_sessions_id";
  DROP TYPE "public"."enum_group_members_source";`)
}
