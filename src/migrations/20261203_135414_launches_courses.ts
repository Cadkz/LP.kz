import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'
import { htmlToMarkup } from '../domain/bodyHtml.mjs'

/**
 * Текст новостей и страниц был разметкой HTML, теперь — разметка сайта, как на cad.kz
 * (визуальный редактор BodyEditor). Уже сохранённый HTML переводится в разметку.
 */
async function bodiesToMarkup(db: MigrateUpArgs['db']) {
  for (const table of ['publications_locales', 'pages_locales']) {
    const { rows } = await db.execute(
      sql.raw(`SELECT "id", "body" FROM "${table}" WHERE "body" LIKE '%<%'`),
    )
    for (const row of rows as { id: number; body: string }[]) {
      const body = htmlToMarkup(row.body, { bold: true })
      await db.execute(
        sql`UPDATE ${sql.identifier(table)} SET "body" = ${body} WHERE "id" = ${row.id}`,
      )
    }
  }
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_courses_formats" AS ENUM('offline', 'online');
  CREATE TYPE "public"."enum_courses_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_launches_status" AS ENUM('open', 'started', 'cancelled');
  CREATE TYPE "public"."enum_launches_source" AS ENUM('sheet', 'admin');
  CREATE TYPE "public"."enum_launches_format" AS ENUM('offline', 'online');
  CREATE TYPE "public"."enum_trainers_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_course_topics_status" AS ENUM('draft', 'published');
  CREATE TYPE "public"."enum_software_status" AS ENUM('draft', 'published');
  CREATE TABLE "courses_formats" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_courses_formats",
  	"id" serial PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "courses" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_courses_status" DEFAULT 'draft' NOT NULL,
  	"slug" varchar,
  	"featured" boolean DEFAULT false,
  	"price" numeric,
  	"installment_enabled" boolean DEFAULT false,
  	"installment_months" numeric DEFAULT 12,
  	"aliases" varchar,
  	"legacy_key" varchar,
  	"legacy_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "courses_locales" (
  	"title" varchar NOT NULL,
  	"summary" varchar,
  	"description" varchar,
  	"duration" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "courses_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"course_topics_id" integer,
  	"software_id" integer
  );
  
  CREATE TABLE "launches" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"status" "enum_launches_status" DEFAULT 'open' NOT NULL,
  	"early_sale" boolean DEFAULT false,
  	"manual_edit" boolean DEFAULT false,
  	"missing" boolean DEFAULT false,
  	"source" "enum_launches_source" DEFAULT 'admin',
  	"code" varchar,
  	"course_id" integer,
  	"title_in_sheet" varchar,
  	"start" timestamp(3) with time zone NOT NULL,
  	"end" timestamp(3) with time zone,
  	"days" numeric,
  	"time" varchar,
  	"format" "enum_launches_format" DEFAULT 'online',
  	"place" varchar,
  	"trainer_id" integer,
  	"teacher_name" varchar,
  	"price" numeric,
  	"seats_min" numeric,
  	"seats_max" numeric,
  	"program_link" varchar,
  	"sheet_row" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "trainers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"status" "enum_trainers_status" DEFAULT 'draft' NOT NULL,
  	"slug" varchar,
  	"photo_id" integer,
  	"photo_url" varchar,
  	"sheet_names" varchar,
  	"legacy_key" varchar,
  	"legacy_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "trainers_locales" (
  	"position" varchar,
  	"qualification" varchar,
  	"resume" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "trainers_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"courses_id" integer
  );
  
  CREATE TABLE "course_topics" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_course_topics_status" DEFAULT 'published' NOT NULL,
  	"slug" varchar,
  	"order" numeric DEFAULT 100,
  	"legacy_key" varchar,
  	"legacy_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "course_topics_locales" (
  	"title" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "software" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_software_status" DEFAULT 'published' NOT NULL,
  	"slug" varchar,
  	"order" numeric DEFAULT 100,
  	"legacy_key" varchar,
  	"legacy_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "software_locales" (
  	"title" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  CREATE TABLE "integrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"state" jsonb NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "publications" ADD COLUMN "cover_url" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "courses_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "launches_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "trainers_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "course_topics_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "software_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "integrations_id" integer;
  ALTER TABLE "courses_formats" ADD CONSTRAINT "courses_formats_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_locales" ADD CONSTRAINT "courses_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_course_topics_fk" FOREIGN KEY ("course_topics_id") REFERENCES "public"."course_topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "courses_rels" ADD CONSTRAINT "courses_rels_software_fk" FOREIGN KEY ("software_id") REFERENCES "public"."software"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "launches" ADD CONSTRAINT "launches_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "launches" ADD CONSTRAINT "launches_trainer_id_trainers_id_fk" FOREIGN KEY ("trainer_id") REFERENCES "public"."trainers"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "trainers" ADD CONSTRAINT "trainers_photo_id_media_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "trainers_locales" ADD CONSTRAINT "trainers_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."trainers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "trainers_rels" ADD CONSTRAINT "trainers_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."trainers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "trainers_rels" ADD CONSTRAINT "trainers_rels_courses_fk" FOREIGN KEY ("courses_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "course_topics_locales" ADD CONSTRAINT "course_topics_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."course_topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "software_locales" ADD CONSTRAINT "software_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."software"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "courses_formats_order_idx" ON "courses_formats" USING btree ("order");
  CREATE INDEX "courses_formats_parent_idx" ON "courses_formats" USING btree ("parent_id");
  CREATE UNIQUE INDEX "courses_slug_idx" ON "courses" USING btree ("slug");
  CREATE UNIQUE INDEX "courses_legacy_key_idx" ON "courses" USING btree ("legacy_key");
  CREATE INDEX "courses_updated_at_idx" ON "courses" USING btree ("updated_at");
  CREATE INDEX "courses_created_at_idx" ON "courses" USING btree ("created_at");
  CREATE UNIQUE INDEX "courses_locales_locale_parent_id_unique" ON "courses_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "courses_rels_order_idx" ON "courses_rels" USING btree ("order");
  CREATE INDEX "courses_rels_parent_idx" ON "courses_rels" USING btree ("parent_id");
  CREATE INDEX "courses_rels_path_idx" ON "courses_rels" USING btree ("path");
  CREATE INDEX "courses_rels_course_topics_id_idx" ON "courses_rels" USING btree ("course_topics_id");
  CREATE INDEX "courses_rels_software_id_idx" ON "courses_rels" USING btree ("software_id");
  CREATE UNIQUE INDEX "launches_code_idx" ON "launches" USING btree ("code");
  CREATE INDEX "launches_course_idx" ON "launches" USING btree ("course_id");
  CREATE INDEX "launches_start_idx" ON "launches" USING btree ("start");
  CREATE INDEX "launches_trainer_idx" ON "launches" USING btree ("trainer_id");
  CREATE INDEX "launches_updated_at_idx" ON "launches" USING btree ("updated_at");
  CREATE INDEX "launches_created_at_idx" ON "launches" USING btree ("created_at");
  CREATE UNIQUE INDEX "trainers_slug_idx" ON "trainers" USING btree ("slug");
  CREATE INDEX "trainers_photo_idx" ON "trainers" USING btree ("photo_id");
  CREATE UNIQUE INDEX "trainers_legacy_key_idx" ON "trainers" USING btree ("legacy_key");
  CREATE INDEX "trainers_updated_at_idx" ON "trainers" USING btree ("updated_at");
  CREATE INDEX "trainers_created_at_idx" ON "trainers" USING btree ("created_at");
  CREATE UNIQUE INDEX "trainers_locales_locale_parent_id_unique" ON "trainers_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "trainers_rels_order_idx" ON "trainers_rels" USING btree ("order");
  CREATE INDEX "trainers_rels_parent_idx" ON "trainers_rels" USING btree ("parent_id");
  CREATE INDEX "trainers_rels_path_idx" ON "trainers_rels" USING btree ("path");
  CREATE INDEX "trainers_rels_courses_id_idx" ON "trainers_rels" USING btree ("courses_id");
  CREATE UNIQUE INDEX "course_topics_slug_idx" ON "course_topics" USING btree ("slug");
  CREATE UNIQUE INDEX "course_topics_legacy_key_idx" ON "course_topics" USING btree ("legacy_key");
  CREATE INDEX "course_topics_updated_at_idx" ON "course_topics" USING btree ("updated_at");
  CREATE INDEX "course_topics_created_at_idx" ON "course_topics" USING btree ("created_at");
  CREATE UNIQUE INDEX "course_topics_locales_locale_parent_id_unique" ON "course_topics_locales" USING btree ("_locale","_parent_id");
  CREATE UNIQUE INDEX "software_slug_idx" ON "software" USING btree ("slug");
  CREATE UNIQUE INDEX "software_legacy_key_idx" ON "software" USING btree ("legacy_key");
  CREATE INDEX "software_updated_at_idx" ON "software" USING btree ("updated_at");
  CREATE INDEX "software_created_at_idx" ON "software" USING btree ("created_at");
  CREATE UNIQUE INDEX "software_locales_locale_parent_id_unique" ON "software_locales" USING btree ("_locale","_parent_id");
  CREATE UNIQUE INDEX "integrations_key_idx" ON "integrations" USING btree ("key");
  CREATE INDEX "integrations_updated_at_idx" ON "integrations" USING btree ("updated_at");
  CREATE INDEX "integrations_created_at_idx" ON "integrations" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_courses_fk" FOREIGN KEY ("courses_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_launches_fk" FOREIGN KEY ("launches_id") REFERENCES "public"."launches"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_trainers_fk" FOREIGN KEY ("trainers_id") REFERENCES "public"."trainers"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_course_topics_fk" FOREIGN KEY ("course_topics_id") REFERENCES "public"."course_topics"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_software_fk" FOREIGN KEY ("software_id") REFERENCES "public"."software"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_integrations_fk" FOREIGN KEY ("integrations_id") REFERENCES "public"."integrations"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_courses_id_idx" ON "payload_locked_documents_rels" USING btree ("courses_id");
  CREATE INDEX "payload_locked_documents_rels_launches_id_idx" ON "payload_locked_documents_rels" USING btree ("launches_id");
  CREATE INDEX "payload_locked_documents_rels_trainers_id_idx" ON "payload_locked_documents_rels" USING btree ("trainers_id");
  CREATE INDEX "payload_locked_documents_rels_course_topics_id_idx" ON "payload_locked_documents_rels" USING btree ("course_topics_id");
  CREATE INDEX "payload_locked_documents_rels_software_id_idx" ON "payload_locked_documents_rels" USING btree ("software_id");
  CREATE INDEX "payload_locked_documents_rels_integrations_id_idx" ON "payload_locked_documents_rels" USING btree ("integrations_id");`)
  await bodiesToMarkup(db)
}

// Таблицы удаляются с CASCADE: ссылки и индексы на них уходят вместе с ними.
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses_formats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "courses_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "launches" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "trainers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "trainers_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "trainers_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_topics" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "course_topics_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "software" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "software_locales" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "integrations" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "courses_formats" CASCADE;
  DROP TABLE "courses" CASCADE;
  DROP TABLE "courses_locales" CASCADE;
  DROP TABLE "courses_rels" CASCADE;
  DROP TABLE "launches" CASCADE;
  DROP TABLE "trainers" CASCADE;
  DROP TABLE "trainers_locales" CASCADE;
  DROP TABLE "trainers_rels" CASCADE;
  DROP TABLE "course_topics" CASCADE;
  DROP TABLE "course_topics_locales" CASCADE;
  DROP TABLE "software" CASCADE;
  DROP TABLE "software_locales" CASCADE;
  DROP TABLE "integrations" CASCADE;
  ALTER TABLE "publications" DROP COLUMN "cover_url";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "courses_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "launches_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "trainers_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "course_topics_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "software_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "integrations_id";
  DROP TYPE "public"."enum_courses_formats";
  DROP TYPE "public"."enum_courses_status";
  DROP TYPE "public"."enum_launches_status";
  DROP TYPE "public"."enum_launches_source";
  DROP TYPE "public"."enum_launches_format";
  DROP TYPE "public"."enum_trainers_status";
  DROP TYPE "public"."enum_course_topics_status";
  DROP TYPE "public"."enum_software_status";`)
}
