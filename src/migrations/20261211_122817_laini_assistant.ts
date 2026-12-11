import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

// Этап 6: ИИ-консультант Лайни — журнал «Диалоги Лайни» и «База знаний Лайни». Изменения
// payment_settings и столбцы bonus, которые Payload добавил к разнице схемы, убраны: их уже сделали
// миграции 20261208_120000_price_bonus и 20261208_150000_markup_all (писались вручную, без снимка).

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "conversations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"topic" varchar,
  	"questions" numeric,
  	"idempotency_key" varchar NOT NULL,
  	"snapshot" jsonb NOT NULL,
  	"state" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "assistant_knowledge" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"product" varchar DEFAULT 'Все',
  	"active" boolean DEFAULT true,
  	"position" numeric DEFAULT 0,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "conversations_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "assistant_knowledge_id" integer;
  CREATE INDEX "conversations_topic_idx" ON "conversations" USING btree ("topic");
  CREATE UNIQUE INDEX "conversations_idempotency_key_idx" ON "conversations" USING btree ("idempotency_key");
  CREATE INDEX "conversations_updated_at_idx" ON "conversations" USING btree ("updated_at");
  CREATE INDEX "conversations_created_at_idx" ON "conversations" USING btree ("created_at");
  CREATE INDEX "assistant_knowledge_updated_at_idx" ON "assistant_knowledge" USING btree ("updated_at");
  CREATE INDEX "assistant_knowledge_created_at_idx" ON "assistant_knowledge" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_conversations_fk" FOREIGN KEY ("conversations_id") REFERENCES "public"."conversations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_assistant_knowledge_fk" FOREIGN KEY ("assistant_knowledge_id") REFERENCES "public"."assistant_knowledge"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_conversations_id_idx" ON "payload_locked_documents_rels" USING btree ("conversations_id");
  CREATE INDEX "payload_locked_documents_rels_assistant_knowledge_id_idx" ON "payload_locked_documents_rels" USING btree ("assistant_knowledge_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "conversations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "assistant_knowledge" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "conversations" CASCADE;
  DROP TABLE "assistant_knowledge" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_conversations_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_assistant_knowledge_fk";
  
  DROP INDEX "payload_locked_documents_rels_conversations_id_idx";
  DROP INDEX "payload_locked_documents_rels_assistant_knowledge_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "conversations_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "assistant_knowledge_id";`)
}
