import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "course_surveys" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"group_id" integer,
  	"course_title" varchar,
  	"name" varchar,
  	"company" varchar,
  	"position" varchar,
  	"company_address" varchar,
  	"phone" varchar,
  	"email" varchar,
  	"rate_trainer" numeric,
  	"rate_organization" numeric,
  	"rate_platform" numeric,
  	"rate_manager" numeric,
  	"expectations" varchar,
  	"novelty" varchar,
  	"level" varchar,
  	"methods" varchar,
  	"methods_other" varchar,
  	"tests" varchar,
  	"tests_other" varchar,
  	"skills" varchar,
  	"prospects" varchar,
  	"recommend" varchar,
  	"programs" varchar,
  	"wishes" varchar,
  	"review" varchar,
  	"publish_ok" boolean,
  	"video_ok" boolean,
  	"socials" varchar,
  	"review_draft_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "course_surveys_id" integer;
  ALTER TABLE "course_surveys" ADD CONSTRAINT "course_surveys_member_id_group_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."group_members"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_surveys" ADD CONSTRAINT "course_surveys_group_id_study_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."study_groups"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "course_surveys" ADD CONSTRAINT "course_surveys_review_draft_id_reviews_id_fk" FOREIGN KEY ("review_draft_id") REFERENCES "public"."reviews"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "course_surveys_member_idx" ON "course_surveys" USING btree ("member_id");
  CREATE INDEX "course_surveys_group_idx" ON "course_surveys" USING btree ("group_id");
  CREATE INDEX "course_surveys_review_draft_idx" ON "course_surveys" USING btree ("review_draft_id");
  CREATE INDEX "course_surveys_updated_at_idx" ON "course_surveys" USING btree ("updated_at");
  CREATE INDEX "course_surveys_created_at_idx" ON "course_surveys" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_course_surveys_fk" FOREIGN KEY ("course_surveys_id") REFERENCES "public"."course_surveys"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_course_surveys_id_idx" ON "payload_locked_documents_rels" USING btree ("course_surveys_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "course_surveys" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "course_surveys" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_course_surveys_fk";
  
  DROP INDEX "payload_locked_documents_rels_course_surveys_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "course_surveys_id";`)
}
