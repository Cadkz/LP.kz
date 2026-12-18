import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "student_password_fails" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"expires_at" timestamp(3) with time zone NOT NULL,
  	"client_hash" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "students" ADD COLUMN "password_hash" varchar;
  ALTER TABLE "students" ADD COLUMN "password_set_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "student_password_fails_id" integer;
  CREATE INDEX "student_password_fails_email_idx" ON "student_password_fails" USING btree ("email");
  CREATE INDEX "student_password_fails_expires_at_idx" ON "student_password_fails" USING btree ("expires_at");
  CREATE INDEX "student_password_fails_client_hash_idx" ON "student_password_fails" USING btree ("client_hash");
  CREATE INDEX "student_password_fails_updated_at_idx" ON "student_password_fails" USING btree ("updated_at");
  CREATE INDEX "student_password_fails_created_at_idx" ON "student_password_fails" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_student_password_fails_fk" FOREIGN KEY ("student_password_fails_id") REFERENCES "public"."student_password_fails"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_student_password_fails_id_idx" ON "payload_locked_documents_rels" USING btree ("student_password_fails_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "student_password_fails" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "student_password_fails" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_student_password_fails_fk";
  
  DROP INDEX "payload_locked_documents_rels_student_password_fails_id_idx";
  ALTER TABLE "students" DROP COLUMN "password_hash";
  ALTER TABLE "students" DROP COLUMN "password_set_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "student_password_fails_id";`)
}
