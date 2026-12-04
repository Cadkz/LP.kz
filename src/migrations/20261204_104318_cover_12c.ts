import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_courses_cover" ADD VALUE 'c12c' BEFORE 'c13';
  ALTER TYPE "public"."enum_course_topics_cover" ADD VALUE 'c12c' BEFORE 'c13';
  ALTER TYPE "public"."enum_software_cover" ADD VALUE 'c12c' BEFORE 'c13';`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "courses" ALTER COLUMN "cover" SET DATA TYPE text;
  DROP TYPE "public"."enum_courses_cover";
  CREATE TYPE "public"."enum_courses_cover" AS ENUM('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12a', 'c12b', 'c13', 'c14', 'c15', 'c16');
  ALTER TABLE "courses" ALTER COLUMN "cover" SET DATA TYPE "public"."enum_courses_cover" USING "cover"::"public"."enum_courses_cover";
  ALTER TABLE "course_topics" ALTER COLUMN "cover" SET DATA TYPE text;
  DROP TYPE "public"."enum_course_topics_cover";
  CREATE TYPE "public"."enum_course_topics_cover" AS ENUM('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12a', 'c12b', 'c13', 'c14', 'c15', 'c16');
  ALTER TABLE "course_topics" ALTER COLUMN "cover" SET DATA TYPE "public"."enum_course_topics_cover" USING "cover"::"public"."enum_course_topics_cover";
  ALTER TABLE "software" ALTER COLUMN "cover" SET DATA TYPE text;
  DROP TYPE "public"."enum_software_cover";
  CREATE TYPE "public"."enum_software_cover" AS ENUM('c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11', 'c12a', 'c12b', 'c13', 'c14', 'c15', 'c16');
  ALTER TABLE "software" ALTER COLUMN "cover" SET DATA TYPE "public"."enum_software_cover" USING "cover"::"public"."enum_software_cover";`)
}
