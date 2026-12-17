import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "students_emails" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL
  );
  
  CREATE TABLE "students_past_courses" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"when" varchar,
  	"certificate_id" integer
  );
  
  CREATE TABLE "students" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"email" varchar NOT NULL,
  	"phone" varchar,
  	"city" varchar,
  	"birthday" timestamp(3) with time zone,
  	"news" boolean DEFAULT false,
  	"consent_at" timestamp(3) with time zone,
  	"consent_version" varchar,
  	"consent_text" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "group_members" ADD COLUMN "certificate_name" varchar;
  ALTER TABLE "group_members" ADD COLUMN "name_confirmed_at" timestamp(3) with time zone;
  ALTER TABLE "student_codes" ADD COLUMN "newcomer" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "students_id" integer;
  ALTER TABLE "students_emails" ADD CONSTRAINT "students_emails_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "students_past_courses" ADD CONSTRAINT "students_past_courses_certificate_id_certificates_id_fk" FOREIGN KEY ("certificate_id") REFERENCES "public"."certificates"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "students_past_courses" ADD CONSTRAINT "students_past_courses_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "students_emails_order_idx" ON "students_emails" USING btree ("_order");
  CREATE INDEX "students_emails_parent_id_idx" ON "students_emails" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "students_emails_email_idx" ON "students_emails" USING btree ("email");
  CREATE INDEX "students_past_courses_order_idx" ON "students_past_courses" USING btree ("_order");
  CREATE INDEX "students_past_courses_parent_id_idx" ON "students_past_courses" USING btree ("_parent_id");
  CREATE INDEX "students_past_courses_certificate_idx" ON "students_past_courses" USING btree ("certificate_id");
  CREATE UNIQUE INDEX "students_email_idx" ON "students" USING btree ("email");
  CREATE INDEX "students_updated_at_idx" ON "students" USING btree ("updated_at");
  CREATE INDEX "students_created_at_idx" ON "students" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_students_fk" FOREIGN KEY ("students_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_students_id_idx" ON "payload_locked_documents_rels" USING btree ("students_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "students_emails" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "students_past_courses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "students" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "students_emails" CASCADE;
  DROP TABLE "students_past_courses" CASCADE;
  DROP TABLE "students" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_students_fk";
  
  DROP INDEX "payload_locked_documents_rels_students_id_idx";
  ALTER TABLE "group_members" DROP COLUMN "certificate_name";
  ALTER TABLE "group_members" DROP COLUMN "name_confirmed_at";
  ALTER TABLE "student_codes" DROP COLUMN "newcomer";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "students_id";`)
}
