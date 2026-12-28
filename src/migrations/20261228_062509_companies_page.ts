import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "companies_page_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "companies_page_benefits_locales" (
  	"title" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "companies_page_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "companies_page_steps_locales" (
  	"title" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "companies_page_faq" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL
  );
  
  CREATE TABLE "companies_page_faq_locales" (
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" varchar NOT NULL
  );
  
  CREATE TABLE "companies_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "companies_page_locales" (
  	"title" varchar,
  	"lead" varchar,
  	"licence_title" varchar,
  	"licence_text" varchar,
  	"seo_title" varchar,
  	"seo_description" varchar,
  	"id" serial PRIMARY KEY NOT NULL,
  	"_locale" "_locales" NOT NULL,
  	"_parent_id" integer NOT NULL
  );
  
  ALTER TABLE "companies_page_benefits" ADD CONSTRAINT "companies_page_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."companies_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "companies_page_benefits_locales" ADD CONSTRAINT "companies_page_benefits_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."companies_page_benefits"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "companies_page_steps" ADD CONSTRAINT "companies_page_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."companies_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "companies_page_steps_locales" ADD CONSTRAINT "companies_page_steps_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."companies_page_steps"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "companies_page_faq" ADD CONSTRAINT "companies_page_faq_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."companies_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "companies_page_faq_locales" ADD CONSTRAINT "companies_page_faq_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."companies_page_faq"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "companies_page_locales" ADD CONSTRAINT "companies_page_locales_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."companies_page"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "companies_page_benefits_order_idx" ON "companies_page_benefits" USING btree ("_order");
  CREATE INDEX "companies_page_benefits_parent_id_idx" ON "companies_page_benefits" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "companies_page_benefits_locales_locale_parent_id_unique" ON "companies_page_benefits_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "companies_page_benefits_locales_parent_id_idx" ON "companies_page_benefits_locales" USING btree ("_parent_id");
  CREATE INDEX "companies_page_steps_order_idx" ON "companies_page_steps" USING btree ("_order");
  CREATE INDEX "companies_page_steps_parent_id_idx" ON "companies_page_steps" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "companies_page_steps_locales_locale_parent_id_unique" ON "companies_page_steps_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "companies_page_steps_locales_parent_id_idx" ON "companies_page_steps_locales" USING btree ("_parent_id");
  CREATE INDEX "companies_page_faq_order_idx" ON "companies_page_faq" USING btree ("_order");
  CREATE INDEX "companies_page_faq_parent_id_idx" ON "companies_page_faq" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "companies_page_faq_locales_locale_parent_id_unique" ON "companies_page_faq_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "companies_page_faq_locales_parent_id_idx" ON "companies_page_faq_locales" USING btree ("_parent_id");
  CREATE UNIQUE INDEX "companies_page_locales_locale_parent_id_unique" ON "companies_page_locales" USING btree ("_locale","_parent_id");
  CREATE INDEX "companies_page_locales_parent_id_idx" ON "companies_page_locales" USING btree ("_parent_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "companies_page_benefits" CASCADE;
  DROP TABLE "companies_page_benefits_locales" CASCADE;
  DROP TABLE "companies_page_steps" CASCADE;
  DROP TABLE "companies_page_steps_locales" CASCADE;
  DROP TABLE "companies_page_faq" CASCADE;
  DROP TABLE "companies_page_faq_locales" CASCADE;
  DROP TABLE "companies_page" CASCADE;
  DROP TABLE "companies_page_locales" CASCADE;`)
}
