import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_trainers_photo_zoom" AS ENUM('near', 'close', 'face');
  ALTER TABLE "trainers" ADD COLUMN "photo_zoom" "enum_trainers_photo_zoom";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "trainers" DROP COLUMN "photo_zoom";
  DROP TYPE "public"."enum_trainers_photo_zoom";`)
}
